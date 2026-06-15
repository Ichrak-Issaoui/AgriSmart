import ollama
import json
import io
import os
import requests as req
import numpy as np
from flask import Flask, jsonify, request, send_file

from pymongo import MongoClient
from pymongo.errors import PyMongoError
from bson import ObjectId
from datetime import datetime

# --- ReportLab imports ---
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.enums import TA_CENTER, TA_LEFT

app = Flask(__name__)
# ── CORS FINAL ────────────────────────────────────────────────────────────────
@app.after_request
def add_cors(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    return response

@app.route('/', defaults={'path': ''}, methods=['OPTIONS'])
@app.route('/<path:path>', methods=['OPTIONS'])
def options_handler(path):
    return jsonify({}), 200


# ── CORS ──────────────────────────────────────────────────────────────────────




# ── MongoDB ───────────────────────────────────────────────────────────────────
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")

# DB pour main.py (agri_smart_db)
client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
db = client['agri_smart_db']

# DB pour les nouvelles routes (agriagent) — même client
db2 = client['agriagent']

WEATHER_API_KEY = "40f4d83d20e42dddcde7de097fea823c"
CITY = "Gafsa"


def clean_doc(doc):
    doc["_id"] = str(doc["_id"])
    return doc


def mongo_find(collection, database=None):
    target_db = database if database is not None else db2
    try:
        client.admin.command("ping")
        docs = list(target_db[collection].find({}))
        return [clean_doc(d) for d in docs], None
    except PyMongoError as e:
        return None, str(e)
    
# ── Ollama AI ─────────────────────────────────────────────────────────────────
def ask_agricultural_agent(moisture, temp, humidity, location):
    prompt = (
        f"The current soil moisture in {location} is {moisture}%, the temperature is {temp}°C, "
        f"and atmospheric humidity is {humidity}%. Decide if we should irrigate the olive trees or fertilize. "
        f"You MUST respond ONLY with a raw JSON object containing these exact keys: "
        f"\"status\", \"action\", \"quantity\", \"reason\" (in French). Do not write any markdown."
    )
    try:
        response = ollama.chat(
            model='llama3', format='json',
            messages=[
                {'role': 'system', 'content': 'You are an expert Agricultural AI. Reply with raw JSON.'},
                {'role': 'user', 'content': prompt},
            ]
        )
        return json.loads(response['message']['content'].strip())
    except Exception as e:
        print(f"AI Error: {e}")
        return {"status": "stable", "action": "Aucune action", "quantity": "0L", "reason": "Analyse basée sur règles."}


def clamp(value, mn=0.0, mx=1.0):
    return max(mn, min(mx, value))


def analyze_climate_soil_risk(crop, temperature, humidity, soil_moisture, ph):
    crop_key = (crop or "").strip().lower()
    score = 0.12
    factors = []
    probable_issue = "Stress agronomique général"
    recommendation = "Surveiller la parcelle."

    if humidity >= 70:
        score += 0.25; factors.append("humidité de l'air élevée")
    elif humidity <= 25:
        score += 0.16; factors.append("air très sec")
    if soil_moisture >= 60:
        score += 0.22; factors.append("humidité du sol élevée")
    elif soil_moisture <= 25:
        score += 0.18; factors.append("stress hydrique possible")
    if ph < 5.8 or ph > 7.8:
        score += 0.12; factors.append("pH hors zone optimale")

    if "ble" in crop_key or "blé" in crop_key or "orge" in crop_key:
        probable_issue = "Risque de rouille ou septoriose sur céréales"
        if 12 <= temperature <= 25 and humidity >= 60:
            score += 0.28; factors.append("conditions favorables aux maladies fongiques des céréales")
        recommendation = "Inspecter les feuilles basses, éviter l'excès d'irrigation."
    elif "tomate" in crop_key:
        probable_issue = "Risque de mildiou ou alternariose sur tomate"
        if 16 <= temperature <= 28 and humidity >= 60:
            score += 0.32; factors.append("conditions favorables au mildiou")
        recommendation = "Surveiller taches brunes, éviter mouillage du feuillage."
    elif "olivier" in crop_key:
        probable_issue = "Risque d'œil de paon ou stress hydrique sur olivier"
        if humidity >= 65 and 10 <= temperature <= 22:
            score += 0.22; factors.append("conditions favorables aux maladies foliaires")
        if soil_moisture <= 25:
            score += 0.14; factors.append("sol sec pour olivier")
        recommendation = "Contrôler les feuilles tachetées, ajuster l'irrigation."
    else:
        if 18 <= temperature <= 28 and humidity >= 65:
            score += 0.22; factors.append("climat favorable aux maladies fongiques")
        recommendation = "Surveiller les symptômes et contacter l'expert si risque élevé."

    risk_level = clamp(score)
    if risk_level >= 0.7:
        severity, alert_title = "critical", "Alerte phytosanitaire élevée"
        risk_label = "élevé"
    elif risk_level >= 0.4:
        severity, alert_title = "warning", "Risque phytosanitaire à surveiller"
        risk_label = "moyen"
    else:
        severity, alert_title = "info", "Risque phytosanitaire faible"
        risk_label = "faible"

    return {
        "risk_level": risk_level,
        "risk_percent": round(risk_level * 100, 1),
        "risk_label": risk_label,
        "severity": severity,
        "alert_title": alert_title,
        "probable_issue": probable_issue,
        "factors": factors,
        "message": f"{alert_title}: {probable_issue}. Facteurs: {', '.join(factors) if factors else 'aucun critique'}.",
        "recommendation": recommendation,
    }


# ══════════════════════════════════════════════════════════════════════════════
# ROUTES MANQUANTES (ajoutées)
# ══════════════════════════════════════════════════════════════════════════════

@app.route("/weather", methods=["GET"])
def get_weather():
    try:
        url = f"http://api.openweathermap.org/data/2.5/weather?q={CITY}&appid={WEATHER_API_KEY}&units=metric&lang=fr"
        res = req.get(url, timeout=5)
        data = res.json()
        if res.status_code != 200:
            return jsonify({"error": "Météo indisponible"}), res.status_code
        return jsonify({
            "city": CITY,
            "temperature": data["main"]["temp"],
            "humidity": data["main"]["humidity"],
            "description": data["weather"][0]["description"],
            "wind_speed": data["wind"]["speed"],
            "feels_like": data["main"]["feels_like"],
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/parcels", methods=["GET"])
def get_parcels():
    # Essaye agriagent d'abord, sinon agri_smart_db
    docs, err = mongo_find("parcels", db2)
    if err or not docs:
        docs, err = mongo_find("parcelles", db)
    if err:
        return jsonify({"error": err}), 503
    return jsonify(docs or [])


@app.route("/alerts", methods=["GET", "POST"])
def get_alerts():
    if request.method == "POST":
        try:
            data = request.json or {}
            data.pop("_id", None)
            db2.alerts.insert_one(data)
            return jsonify({"status": "created"}), 201
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    # GET
    docs, err = mongo_find("alerts", db2)
    if err or not docs:
        docs, err = mongo_find("alerts", db)
    if err:
        return jsonify({"error": err}), 503
    return jsonify(docs or [])

@app.route("/recommendations", methods=["GET"])
def get_recommendations():
    docs, err = mongo_find("recommendations", db2)
    if err:
        return jsonify({"error": err}), 503
    return jsonify(docs or [])


@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.json or {}
        result = analyze_climate_soil_risk(
            crop=data.get("crop", ""),
            temperature=float(data.get("temperature", 25)),
            humidity=float(data.get("humidity", 50)),
            soil_moisture=float(data.get("soilMoisture", data.get("soil_moisture", 40))),
            ph=float(data.get("ph", 7)),
        )
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/disease-image-analyze", methods=["POST"])
def analyze_disease_image():
    try:
        if "image" not in request.files:
            return jsonify({"error": "Image requise"}), 400

        image_file = request.files["image"]
        img_bytes = image_file.read()  # ← Read FIRST before anything else

        if not img_bytes:
            return jsonify({"error": "Fichier vide"}), 400

        import tensorflow as tf
        BASE_DIR = os.path.dirname(os.path.abspath(__file__))
        model_path = os.path.join(BASE_DIR, "models", "Plant_Disease_Detection.h5")
        class_path = os.path.join(BASE_DIR, "models", "class_indices.json")

        if not os.path.exists(model_path):
            return jsonify({"error": f"Modèle introuvable: {model_path}"}), 500

        if not os.path.exists(class_path):
            return jsonify({"error": f"class_indices.json introuvable: {class_path}"}), 500

        model = tf.keras.models.load_model(model_path, compile=False)

        with open(class_path, "r", encoding="utf-8-sig") as f:
            class_indices = json.load(f)
        classes = {v: k for k, v in class_indices.items()}

        image = tf.io.decode_image(img_bytes, channels=3, expand_animations=False)
        image = tf.image.resize(image, (224, 224))
        image = tf.cast(image, tf.float32) / 255.0
        batch = np.expand_dims(image.numpy(), axis=0)

        prediction = model.predict(batch, verbose=0)[0]
        class_index = int(np.argmax(prediction))
        confidence = float(prediction[class_index])
        raw_label = classes.get(class_index, f"Classe {class_index}")
        label = raw_label.replace("___", " - ").replace("_", " ")
        is_healthy = "healthy" in raw_label.lower()

        top_indices = np.argsort(prediction)[-3:][::-1]
        top_predictions = [
            {
                "label": classes.get(int(i), f"Classe {int(i)}").replace("___", " - ").replace("_", " "),
                "confidence": float(prediction[i])
            }
            for i in top_indices
        ]

        return jsonify({
            "label": label,
            "status": "healthy" if is_healthy else "anomaly",
            "confidence": confidence,
            "anomaly_probability": 0.0 if is_healthy else confidence,
            "top_predictions": top_predictions,
        })

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


# ══════════════════════════════════════════════════════════════════════════════
# ROUTES EXISTANTES (conservées)
# ══════════════════════════════════════════════════════════════════════════════

@app.route('/api/recommendation', methods=['POST'])
def get_recommendation():
    try:
        data = request.json
        ai_analysis = ask_agricultural_agent(
            float(data.get('moisture', 50)),
            float(data.get('temperature', 25)),
            float(data.get('humidity', 60)),
            data.get('zone_name', 'Gafsa')
        )
        return jsonify({**ai_analysis, "agent_name": "Llama 3 Agricultural Agent"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route('/api/generate-report', methods=['POST'])
def generate_report():
    try:
        data = request.json
        parcel_id = data.get('parcelId')

        parcel_data = None
        try:
            parcel_data = db.parcelles.find_one({"_id": ObjectId(parcel_id)})
        except Exception:
            parcel_data = db.parcelles.find_one({"_id": parcel_id})

        alerts_list = list(db.alerts.find({"parcelId": parcel_id}))
        parcel_name = parcel_data.get('name', 'Parcelle Inconnue') if parcel_data else 'Parcelle Inconnue'

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4,
                                rightMargin=2*cm, leftMargin=2*cm,
                                topMargin=2*cm, bottomMargin=2*cm)
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle('CustomTitle', parent=styles['Title'],
                                     fontSize=20, textColor=colors.HexColor('#2E7D32'),
                                     spaceAfter=6, alignment=TA_CENTER)
        subtitle_style = ParagraphStyle('Subtitle', parent=styles['Normal'],
                                        fontSize=11, textColor=colors.HexColor('#555555'),
                                        spaceAfter=4, alignment=TA_CENTER)
        section_style = ParagraphStyle('Section', parent=styles['Heading2'],
                                       fontSize=13, textColor=colors.HexColor('#1B5E20'),
                                       spaceBefore=14, spaceAfter=6)
        body_style = ParagraphStyle('Body', parent=styles['Normal'],
                                    fontSize=10, leading=16, textColor=colors.HexColor('#333333'))

        story = []
        story.append(Paragraph("AgriSmart — Rapport de Parcelle", title_style))
        story.append(Paragraph(f"Parcelle : {parcel_name}", subtitle_style))
        story.append(Paragraph(f"Généré le : {datetime.now().strftime('%d/%m/%Y à %H:%M')}", subtitle_style))
        story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#2E7D32'), spaceAfter=12))

        if parcel_data:
            story.append(Paragraph("Informations de la Parcelle", section_style))
            info_rows = [["Champ", "Valeur"],
                         ["Nom", parcel_data.get('name', '-')],
                         ["Zone", parcel_data.get('location', parcel_data.get('zone', '-'))],
                         ["Surface", parcel_data.get('surface', parcel_data.get('area', '-'))],
                         ["Culture", parcel_data.get('culture', parcel_data.get('crop', '-'))]]
            t = Table(info_rows, colWidths=[5*cm, 11*cm])
            t.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#2E7D32')),
                ('TEXTCOLOR', (0,0), (-1,0), colors.white),
                ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
                ('FONTSIZE', (0,0), (-1,-1), 10),
                ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.HexColor('#F1F8E9'), colors.white]),
                ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#BDBDBD')),
                ('PADDING', (0,0), (-1,-1), 6),
            ]))
            story.append(t)

        story.append(Paragraph("Historique des Alertes", section_style))
        if alerts_list:
            rows = [["#", "Message", "Date", "Statut"]]
            for i, a in enumerate(alerts_list, 1):
                dv = a.get('date', a.get('createdAt', '-'))
                if hasattr(dv, 'strftime'):
                    dv = dv.strftime('%d/%m/%Y')
                rows.append([str(i), a.get('message', '-'), str(dv), a.get('status', a.get('type', '-'))])
            at = Table(rows, colWidths=[1*cm, 9*cm, 4*cm, 3*cm])
            at.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#388E3C')),
                ('TEXTCOLOR', (0,0), (-1,0), colors.white),
                ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
                ('FONTSIZE', (0,0), (-1,-1), 9),
                ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F9FBE7')]),
                ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#BDBDBD')),
                ('PADDING', (0,0), (-1,-1), 5),
            ]))
            story.append(at)
        else:
            story.append(Paragraph("Aucune alerte enregistrée.", body_style))

        story.append(Spacer(1, 20))
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor('#BDBDBD')))
        story.append(Paragraph("Ce rapport a été généré automatiquement par AgriSmart AI.",
                                ParagraphStyle('Footer', parent=styles['Normal'], fontSize=8,
                                               textColor=colors.grey, alignment=TA_CENTER, spaceBefore=6)))
        doc.build(story)
        buffer.seek(0)
        filename = f"rapport_{parcel_name.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d')}.pdf"
        return send_file(buffer, mimetype='application/pdf', as_attachment=True, download_name=filename)

    except Exception as e:
        print(f"Report Error: {e}")
        return jsonify({"status": "error", "message": str(e)}), 500


if __name__ == '__main__':
    print("🚀 AgriSmart AI Core Server is running on port 5001...")
    app.run(host='0.0.0.0', port=5001, debug=True)