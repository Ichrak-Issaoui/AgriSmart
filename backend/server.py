from flask import Flask, request, jsonify
from flask_cors import CORS
import tensorflow as tf
import numpy as np
import requests
import os
import json

from pymongo import MongoClient
from pymongo.errors import PyMongoError

app = Flask(__name__)
CORS(app)

WEATHER_API_KEY = "40f4d83d20e42dddcde7de097fea823c"
CITY = "Gafsa"

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB = os.getenv("MONGO_DB", "agriagent")

mongo_client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
db = mongo_client[MONGO_DB]

BASE_DIR = os.path.dirname(__file__)
DISEASE_MODEL_PATH = os.path.join(BASE_DIR, "models", "Plant_Disease_Detection.h5")
CLASS_INDICES_PATH = os.path.join(BASE_DIR, "models", "class_indices.json")

disease_image_model = None
disease_classes = None


def clean_mongo_doc(doc):
    doc["_id"] = str(doc["_id"])
    return doc


def mongo_find(collection_name, query=None):
    query = query or {}

    try:
        mongo_client.admin.command("ping")
        docs = list(db[collection_name].find(query))
        return [clean_mongo_doc(doc) for doc in docs], None
    except PyMongoError as e:
        return None, str(e)


def normalize_crop(crop):
    return (crop or "").strip().lower()


def clamp(value, min_value=0.0, max_value=1.0):
    return max(min_value, min(max_value, value))


def analyze_climate_soil_risk(crop, temperature, humidity, soil_moisture, ph):
    crop_key = normalize_crop(crop)
    score = 0.12
    factors = []
    probable_issue = "Stress agronomique general"
    recommendation = "Surveiller la parcelle et verifier les feuilles dans les prochains jours."

    if humidity >= 70:
        score += 0.25
        factors.append("humidite de l'air elevee")
    elif humidity <= 25:
        score += 0.16
        factors.append("air tres sec")

    if soil_moisture >= 60:
        score += 0.22
        factors.append("humidite du sol elevee")
    elif soil_moisture <= 25:
        score += 0.18
        factors.append("stress hydrique possible")

    if ph < 5.8 or ph > 7.8:
        score += 0.12
        factors.append("pH hors zone optimale")

    if "ble" in crop_key or "blé" in crop_key or "orge" in crop_key:
        probable_issue = "Risque de rouille ou septoriose sur cereales"
        if 12 <= temperature <= 25 and humidity >= 60:
            score += 0.28
            factors.append("temperature favorable aux maladies fongiques des cereales")
        recommendation = (
            "Inspecter les feuilles basses, eviter l'exces d'irrigation, "
            "ameliorer l'aeration et demander validation expert avant traitement."
        )

    elif "tomate" in crop_key:
        probable_issue = "Risque de mildiou ou alternariose sur tomate"
        if 16 <= temperature <= 28 and humidity >= 60:
            score += 0.32
            factors.append("conditions favorables au mildiou de la tomate")
        recommendation = (
            "Surveiller taches brunes et jaunissement, eviter mouillage du feuillage, "
            "renforcer drainage et appliquer prevention si symptomes."
        )

    elif "olivier" in crop_key:
        probable_issue = "Risque d'oeil de paon ou stress hydrique sur olivier"
        if humidity >= 65 and 10 <= temperature <= 22:
            score += 0.22
            factors.append("conditions favorables aux maladies foliaires de l'olivier")
        if soil_moisture <= 25:
            score += 0.14
            factors.append("sol sec pour olivier")
        recommendation = (
            "Controler les feuilles tachetees, ajuster l'irrigation, tailler pour aerer "
            "et planifier une prevention cuivree si necessaire."
        )

    else:
        if 18 <= temperature <= 28 and humidity >= 65:
            score += 0.22
            factors.append("climat favorable aux maladies fongiques")
        recommendation = (
            "Surveiller les symptomes, comparer avec l'analyse d'image et contacter l'expert "
            "si le risque reste eleve."
        )

    risk_level = clamp(score)

    if risk_level >= 0.7:
        risk_label = "eleve"
        severity = "critical"
        alert_title = "Alerte phytosanitaire elevee"
    elif risk_level >= 0.4:
        risk_label = "moyen"
        severity = "warning"
        alert_title = "Risque phytosanitaire a surveiller"
    else:
        risk_label = "faible"
        severity = "info"
        alert_title = "Risque phytosanitaire faible"

    message = (
        f"{alert_title}: {probable_issue}. "
        f"Facteurs observes: {', '.join(factors) if factors else 'aucun facteur critique majeur'}."
    )

    return {
        "risk_level": risk_level,
        "risk_percent": round(risk_level * 100, 1),
        "risk_label": risk_label,
        "severity": severity,
        "alert_title": alert_title,
        "probable_issue": probable_issue,
        "factors": factors,
        "message": message,
        "recommendation": recommendation,
    }


def get_disease_image_model():
    global disease_image_model

    if disease_image_model is None:
        disease_image_model = tf.keras.models.load_model(
            DISEASE_MODEL_PATH,
            compile=False,
        )

    return disease_image_model


def get_disease_classes():
    global disease_classes

    if disease_classes is None:
        with open(CLASS_INDICES_PATH, "r", encoding="utf-8-sig") as file:
            class_indices = json.load(file)

        disease_classes = {index: name for name, index in class_indices.items()}

    return disease_classes


def prepare_disease_image(file_storage):
    image_bytes = file_storage.read()
    image = tf.io.decode_image(image_bytes, channels=3, expand_animations=False)
    image = tf.image.resize(image, (224, 224))
    image = tf.cast(image, tf.float32) / 255.0
    return np.expand_dims(image.numpy(), axis=0)


def format_disease_label(label):
    return label.replace("___", " - ").replace("_", " ")


@app.route("/weather", methods=["GET"])
def get_weather():
    try:
        url = (
            "http://api.openweathermap.org/data/2.5/weather"
            f"?q={CITY}&appid={WEATHER_API_KEY}&units=metric&lang=fr"
        )

        res = requests.get(url, timeout=5)
        data = res.json()

        if res.status_code != 200:
            return jsonify({"error": "Impossible de recuperer la meteo"}), res.status_code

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


@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.json
        if not data:
            return jsonify({"error": "données requises"}), 400

        crop = data.get("crop", "")
        temperature = float(data.get("temperature", 28))
        humidity = float(data.get("humidity", 50))
        soil_moisture = float(data.get("soilMoisture", 45))
        ph = float(data.get("ph", 6.5))

        result = analyze_climate_soil_risk(crop, temperature, humidity, soil_moisture, ph)
        return jsonify(result)

    except Exception as e:
        print("ERREUR:", str(e))
        return jsonify({"error": str(e)}), 500
@app.route("/alerts", methods=["POST"])
def add_alert():
    try:
        data = request.json
        if not data:
            return jsonify({"error": "données requises"}), 400
        db.alerts.insert_one(data)
        return jsonify({"status": "created"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/disease-image-analyze", methods=["POST"])
def analyze_disease_image():
    try:
        if "image" not in request.files:
            return jsonify({"error": "Image requise"}), 400

        image_file = request.files["image"]

        if image_file.filename == "":
            return jsonify({"error": "Nom de fichier invalide"}), 400

        image_batch = prepare_disease_image(image_file)
        prediction = get_disease_image_model().predict(image_batch, verbose=0)[0]

        class_index = int(np.argmax(prediction))
        confidence = float(prediction[class_index])

        classes = get_disease_classes()
        raw_label = classes.get(class_index, f"Classe {class_index}")
        label = format_disease_label(raw_label)

        is_healthy = "healthy" in raw_label.lower()

        top_indices = np.argsort(prediction)[-3:][::-1]
        top_predictions = [
            {
                "label": format_disease_label(classes.get(int(index), f"Classe {int(index)}")),
                "confidence": float(prediction[index]),
            }
            for index in top_indices
        ]

        return jsonify({
            "label": label,
            "raw_label": raw_label,
            "status": "healthy" if is_healthy else "anomaly",
            "confidence": confidence,
            "anomaly_probability": 0.0 if is_healthy else confidence,
            "class_index": class_index,
            "top_predictions": top_predictions,
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/mongo/health", methods=["GET"])
def mongo_health():
    try:
        mongo_client.admin.command("ping")

        return jsonify({
            "status": "online",
            "database": MONGO_DB,
            "uri": MONGO_URI,
        })

    except PyMongoError as e:
        return jsonify({
            "status": "offline",
            "error": str(e),
        }), 503


@app.route("/users", methods=["GET"])
def get_users():
    users, error = mongo_find("users")

    if error:
        return jsonify({"error": error}), 503

    safe_users = [
        {key: value for key, value in user.items() if key != "password"}
        for user in users
    ]

    return jsonify(safe_users)


@app.route("/parcels", methods=["GET"])
def get_parcels():
    parcels, error = mongo_find("parcels")

    if error:
        return jsonify({"error": error}), 503

    return jsonify(parcels)


@app.route("/alerts", methods=["GET"])
def get_alerts():
    alerts, error = mongo_find("alerts")

    if error:
        return jsonify({"error": error}), 503

    return jsonify(alerts)

@app.route('/alerts/<alert_id>/resolve', methods=['PATCH'])
def resolve_alert(alert_id):
    # Mise à jour dans MongoDB
    result = db.alerts.update_one(
        {"id": alert_id}, 
        {"$set": {"resolved": True}}
    )
    if result.modified_count > 0:
        return {"status": "success"}, 200
    return {"status": "not_found"}, 404

@app.route("/parcels", methods=["POST"])
def add_parcel():
    try:
        data = request.json
        if not data:
            return jsonify({"error": "données requises"}), 400
        db.parcels.insert_one(data)
        return jsonify({"status": "created"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/recommendations", methods=["GET"])
def get_recommendations():
    recommendations, error = mongo_find("recommendations")

    if error:
        return jsonify({"error": error}), 503

    return jsonify(recommendations)


@app.route("/seed", methods=["POST", "GET"])
def seed_database():
    try:
        mongo_client.admin.command("ping")

        db.users.delete_many({})
        db.parcels.delete_many({})
        db.alerts.delete_many({})
        db.recommendations.delete_many({})

        users = [
            {"id": "u1", "name": "Ahmed Ben Salah", "role": "farmer", "email": "ahmed@farm.tn", "password": "demo", "status": "active"},
            {"id": "u2", "name": "Dr. Leila Mansour", "role": "expert", "email": "leila@agri.tn", "password": "demo", "status": "active"},
            {"id": "u3", "name": "Admin Systeme", "role": "admin", "email": "admin@agri.tn", "password": "demo", "status": "active"},
        ]

        parcels = [
            {
                "id": "p1",
                "name": "Parcelle Nord",
                "crop": "Ble dur",
                "areaha": 4.2,
                "soilParams": {"humidity": 38, "fertility": 72, "type": "loamy", "ph": 6.8},
                "plantedDate": "2026-01-15",
                "expectedHarvest": "2026-06-20",
                "status": "growing",
                "irrigationSchedule": "Tous les 3 jours",
            },
            {
                "id": "p2",
                "name": "Parcelle Sud",
                "crop": "Olivier",
                "areaha": 6.8,
                "soilParams": {"humidity": 21, "fertility": 55, "type": "sandy", "ph": 7.2},
                "plantedDate": "2025-03-10",
                "expectedHarvest": "2026-10-15",
                "status": "alert",
                "irrigationSchedule": "Hebdomadaire",
            },
            {
                "id": "p3",
                "name": "Parcelle Est",
                "crop": "Tomate",
                "areaha": 1.5,
                "soilParams": {"humidity": 62, "fertility": 88, "type": "loamy", "ph": 6.5},
                "plantedDate": "2026-03-01",
                "expectedHarvest": "2026-07-01",
                "status": "growing",
                "irrigationSchedule": "Quotidien",
            },
            {
                "id": "p4",
                "name": "Parcelle Ouest",
                "crop": "Orge",
                "areaha": 3.1,
                "soilParams": {"humidity": 45, "fertility": 60, "type": "clay", "ph": 7.0},
                "plantedDate": "2026-02-01",
                "expectedHarvest": "2026-07-10",
                "status": "harvesting",
            },
        ]

        alerts = [
            {"id": "a1", "parcelId": "p2", "type": "drought", "severity": "critical", "message": "Humidite du sol critique (21%) dans Parcelle Sud. Irrigation urgente recommandee.", "timestamp": "2026-05-24T08:00:00Z", "resolved": False},
            {"id": "a2", "parcelId": "p1", "type": "nutrient", "severity": "warning", "message": "Carence en azote detectee dans Parcelle Nord. Fertilisation adaptee conseillee.", "timestamp": "2026-05-23T14:30:00Z", "resolved": False},
            {"id": "a3", "parcelId": "p4", "type": "harvest", "severity": "info", "message": "Parcelle Ouest: recolte prevue dans 16 jours. Preparer les equipements.", "timestamp": "2026-05-24T06:00:00Z", "resolved": False},
            {"id": "a4", "parcelId": "p3", "type": "disease", "severity": "warning", "message": "Risque de mildiou detecte sur Parcelle Est (humidite elevee + temperatures douces).", "timestamp": "2026-05-22T09:00:00Z", "resolved": False},
        ]

        recommendations = [
            {"id": "r1", "parcelId": "p2", "type": "irrigation", "priority": "high", "title": "Irrigation immediate requise", "detail": "L'humidite du sol est a 21%, bien en dessous du seuil critique de 30% pour l'olivier. Appliquer 35mm d'eau des maintenant.", "generatedAt": "2026-05-24T08:01:00Z", "aiConfidence": 94},
            {"id": "r2", "parcelId": "p1", "type": "fertilization", "priority": "medium", "title": "Fertilisation azotee recommandee", "detail": "Apporter 80 kg/ha d'uree (46% N) en deux fractions pour corriger la carence detectee.", "generatedAt": "2026-05-23T14:35:00Z", "aiConfidence": 87},
            {"id": "r3", "parcelId": "p3", "type": "disease_prevention", "priority": "medium", "title": "Prevention mildiou - Tomate", "detail": "Appliquer un fongicide preventif a base de cuivre avant les pluies prevues.", "generatedAt": "2026-05-22T09:05:00Z", "aiConfidence": 79},
            {"id": "r4", "parcelId": "p4", "type": "harvest", "priority": "low", "title": "Planifier la recolte de l'orge", "detail": "Programmer la moissonneuse-batteuse et surveiller le taux d'humidite des grains.", "generatedAt": "2026-05-24T06:05:00Z", "aiConfidence": 91},
        ]

        db.users.insert_many(users)
        db.parcels.insert_many(parcels)
        db.alerts.insert_many(alerts)
        db.recommendations.insert_many(recommendations)

        return jsonify({
            "status": "seeded",
            "database": MONGO_DB,
            "users": len(users),
            "parcels": len(parcels),
            "alerts": len(alerts),
            "recommendations": len(recommendations),
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=False)
