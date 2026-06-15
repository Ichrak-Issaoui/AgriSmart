import os
import io
import json
import traceback
from datetime import datetime

import numpy as np
import requests
import tensorflow as tf

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS

from pymongo import MongoClient
from pymongo.errors import PyMongoError
from bson import ObjectId

# ── ReportLab ──────────────────────────────────────────────────────────────────
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer,
    Table, TableStyle, HRFlowable, PageBreak, KeepTogether
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.graphics.shapes import Drawing, Rect, String as GString

# ══════════════════════════════════════════════════════════════════════════════
#  CONFIG
# ══════════════════════════════════════════════════════════════════════════════
WEATHER_API_KEY = "40f4d83d20e42dddcde7de097fea823c"
CITY            = "Gafsa"

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB  = os.getenv("MONGO_DB",  "agriagent")

BASE_DIR            = os.path.dirname(__file__)
DISEASE_MODEL_PATH  = os.path.join(BASE_DIR, "models", "Plant_Disease_Detection.h5")
CLASS_INDICES_PATH  = os.path.join(BASE_DIR, "models", "class_indices.json")

# ══════════════════════════════════════════════════════════════════════════════
#  FLASK + CORS
# ══════════════════════════════════════════════════════════════════════════════
app = Flask(__name__)
CORS(app,
     origins=["http://localhost:5173"],
     methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
     allow_headers=["Content-Type", "Authorization"],
     supports_credentials=True)

@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin']      = 'http://localhost:5173'
    response.headers['Access-Control-Allow-Headers']     = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods']     = 'GET, POST, PUT, DELETE, PATCH, OPTIONS'
    response.headers['Access-Control-Allow-Credentials'] = 'true'
    if request.method == 'OPTIONS':
        response.status_code = 200
    return response

# ══════════════════════════════════════════════════════════════════════════════
#  MONGODB
# ══════════════════════════════════════════════════════════════════════════════
mongo_client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
db           = mongo_client[MONGO_DB]

def clean_mongo_doc(doc):
    doc["_id"] = str(doc["_id"])
    return doc

def mongo_find(collection_name, query=None):
    query = query or {}
    try:
        mongo_client.admin.command("ping")
        docs = list(db[collection_name].find(query))
        return [clean_mongo_doc(d) for d in docs], None
    except PyMongoError as e:
        return None, str(e)

# ══════════════════════════════════════════════════════════════════════════════
#  ML MODEL (disease image)
# ══════════════════════════════════════════════════════════════════════════════
disease_image_model = None
disease_classes     = None

def get_disease_image_model():
    global disease_image_model
    if disease_image_model is None:
        disease_image_model = tf.keras.models.load_model(
            DISEASE_MODEL_PATH, compile=False)
    return disease_image_model

def get_disease_classes():
    global disease_classes
    if disease_classes is None:
        with open(CLASS_INDICES_PATH, "r", encoding="utf-8-sig") as f:
            ci = json.load(f)
        disease_classes = {idx: name for name, idx in ci.items()}
    return disease_classes

def prepare_disease_image(file_storage):
    img_bytes = file_storage.read()
    img = tf.io.decode_image(img_bytes, channels=3, expand_animations=False)
    img = tf.image.resize(img, (224, 224))
    img = tf.cast(img, tf.float32) / 255.0
    return np.expand_dims(img.numpy(), axis=0)

def format_disease_label(label):
    return label.replace("___", " - ").replace("_", " ")

# ══════════════════════════════════════════════════════════════════════════════
#  RISK ANALYSIS (climate + soil)
# ══════════════════════════════════════════════════════════════════════════════
def clamp(value, mn=0.0, mx=1.0):
    return max(mn, min(mx, value))

def normalize_crop(crop):
    return (crop or "").strip().lower()

def analyze_climate_soil_risk(crop, temperature, humidity, soil_moisture, ph):
    crop_key = normalize_crop(crop)
    score    = 0.12
    factors  = []
    probable_issue = "Stress agronomique general"
    recommendation = "Surveiller la parcelle et verifier les feuilles dans les prochains jours."

    if humidity >= 70:
        score += 0.25; factors.append("humidite de l'air elevee")
    elif humidity <= 25:
        score += 0.16; factors.append("air tres sec")

    if soil_moisture >= 60:
        score += 0.22; factors.append("humidite du sol elevee")
    elif soil_moisture <= 25:
        score += 0.18; factors.append("stress hydrique possible")

    if ph < 5.8 or ph > 7.8:
        score += 0.12; factors.append("pH hors zone optimale")

    if "ble" in crop_key or "blé" in crop_key or "orge" in crop_key:
        probable_issue = "Risque de rouille ou septoriose sur cereales"
        if 12 <= temperature <= 25 and humidity >= 60:
            score += 0.28; factors.append("temperature favorable aux maladies fongiques des cereales")
        recommendation = ("Inspecter les feuilles basses, eviter l'exces d'irrigation, "
                          "ameliorer l'aeration et demander validation expert avant traitement.")

    elif "tomate" in crop_key:
        probable_issue = "Risque de mildiou ou alternariose sur tomate"
        if 16 <= temperature <= 28 and humidity >= 60:
            score += 0.32; factors.append("conditions favorables au mildiou de la tomate")
        recommendation = ("Surveiller taches brunes et jaunissement, eviter mouillage du feuillage, "
                          "renforcer drainage et appliquer prevention si symptomes.")

    elif "olivier" in crop_key:
        probable_issue = "Risque d'oeil de paon ou stress hydrique sur olivier"
        if humidity >= 65 and 10 <= temperature <= 22:
            score += 0.22; factors.append("conditions favorables aux maladies foliaires de l'olivier")
        if soil_moisture <= 25:
            score += 0.14; factors.append("sol sec pour olivier")
        recommendation = ("Controler les feuilles tachetees, ajuster l'irrigation, tailler pour aerer "
                          "et planifier une prevention cuivree si necessaire.")
    else:
        if 18 <= temperature <= 28 and humidity >= 65:
            score += 0.22; factors.append("climat favorable aux maladies fongiques")
        recommendation = ("Surveiller les symptomes, comparer avec l'analyse d'image et contacter l'expert "
                          "si le risque reste eleve.")

    risk_level = clamp(score)
    if risk_level >= 0.7:
        risk_label, severity, alert_title = "eleve",  "critical", "Alerte phytosanitaire elevee"
    elif risk_level >= 0.4:
        risk_label, severity, alert_title = "moyen",  "warning",  "Risque phytosanitaire a surveiller"
    else:
        risk_label, severity, alert_title = "faible", "info",     "Risque phytosanitaire faible"

    message = (f"{alert_title}: {probable_issue}. "
               f"Facteurs observes: {', '.join(factors) if factors else 'aucun facteur critique majeur'}.")

    return {"risk_level": risk_level, "risk_percent": round(risk_level * 100, 1),
            "risk_label": risk_label, "severity": severity,
            "alert_title": alert_title, "probable_issue": probable_issue,
            "factors": factors, "message": message, "recommendation": recommendation}

# ══════════════════════════════════════════════════════════════════════════════
#  PDF HELPERS — Palette couleurs AgriSmart
# ══════════════════════════════════════════════════════════════════════════════
C_GREEN_DARK  = colors.HexColor('#1B5E20')
C_GREEN_MED   = colors.HexColor('#2E7D32')
C_GREEN_LIGHT = colors.HexColor('#43A047')
C_GREEN_BG    = colors.HexColor('#F1F8E9')
C_GREEN_ROW   = colors.HexColor('#E8F5E9')
C_RED         = colors.HexColor('#C62828')
C_RED_BG      = colors.HexColor('#FFEBEE')
C_ORANGE      = colors.HexColor('#E65100')
C_ORANGE_BG   = colors.HexColor('#FFF3E0')
C_BLUE        = colors.HexColor('#1565C0')
C_BLUE_BG     = colors.HexColor('#E3F2FD')
C_GREY        = colors.HexColor('#424242')
C_GREY_LIGHT  = colors.HexColor('#F5F5F5')
C_GREY_BORDER = colors.HexColor('#BDBDBD')
C_WHITE       = colors.white

SEVERITY_MAP = {
    'critical': ('CRITIQUE',    C_RED,    C_RED_BG),
    'warning':  ('ATTENTION',   C_ORANGE, C_ORANGE_BG),
    'info':     ('INFO',        C_BLUE,   C_BLUE_BG),
    'drought':  ('SECHERESSE',  C_RED,    C_RED_BG),
    'nutrient': ('NUTRITION',   C_ORANGE, C_ORANGE_BG),
    'disease':  ('MALADIE',     C_RED,    C_RED_BG),
    'harvest':  ('RECOLTE',     C_BLUE,   C_BLUE_BG),
}

PRIO_MAP = {
    'high':   ('PRIORITE HAUTE',   C_RED,    C_RED_BG),
    'medium': ('PRIORITE MOYENNE', C_ORANGE, C_ORANGE_BG),
    'low':    ('PRIORITE BASSE',   C_BLUE,   C_BLUE_BG),
}

STATUS_FR = {
    'growing':    ('En croissance', C_GREEN_MED),
    'alert':      ('En alerte',     C_RED),
    'harvesting': ('En recolte',    C_BLUE),
    'dormant':    ('Dormante',      C_GREY),
}

def risk_bar(risk_percent, width=12*cm, height=16):
    d = Drawing(width + 40, height + 10)
    d.add(Rect(0, 4, width, height,
               strokeColor=C_GREY_BORDER, strokeWidth=0.5,
               fillColor=colors.HexColor('#E0E0E0')))
    fill_w = max(4, (risk_percent / 100) * width)
    bar_color = C_RED if risk_percent >= 70 else (C_ORANGE if risk_percent >= 40 else C_GREEN_MED)
    d.add(Rect(0, 4, fill_w, height, strokeColor=None, fillColor=bar_color))
    d.add(GString(width + 6, 8, f"{risk_percent:.0f}%",
                  fontName='Helvetica-Bold', fontSize=9, fillColor=C_GREY))
    return d

def pdf_styles():
    base = getSampleStyleSheet()
    return {
        'title':     ParagraphStyle('T',  parent=base['Normal'], fontSize=22,
                                    fontName='Helvetica-Bold', textColor=C_WHITE,
                                    alignment=TA_LEFT, leading=26),
        'subtitle':  ParagraphStyle('Su', parent=base['Normal'], fontSize=10,
                                    textColor=colors.HexColor('#C8E6C9'), alignment=TA_LEFT),
        'section':   ParagraphStyle('Sc', parent=base['Normal'], fontSize=13,
                                    fontName='Helvetica-Bold', textColor=C_GREEN_DARK,
                                    spaceBefore=16, spaceAfter=8),
        'body':      ParagraphStyle('Bo', parent=base['Normal'], fontSize=10,
                                    textColor=C_GREY, leading=16),
        'small':     ParagraphStyle('Sm', parent=base['Normal'], fontSize=8,
                                    textColor=colors.grey, leading=12),
        'bold':      ParagraphStyle('Bl', parent=base['Normal'], fontSize=10,
                                    fontName='Helvetica-Bold', textColor=C_GREY),
        'alert_msg': ParagraphStyle('Am', parent=base['Normal'], fontSize=9,
                                    textColor=C_GREY, leading=14),
        'reco':      ParagraphStyle('Rc', parent=base['Normal'], fontSize=9,
                                    textColor=C_GREEN_DARK,
                                    fontName='Helvetica-BoldOblique', leading=14),
        'footer':    ParagraphStyle('Ft', parent=base['Normal'], fontSize=7,
                                    textColor=colors.grey, alignment=TA_CENTER),
    }

# ══════════════════════════════════════════════════════════════════════════════
#  BUILD PHYTO PDF
# ══════════════════════════════════════════════════════════════════════════════
def build_phyto_pdf(parcels, alerts, recommendations):
    buffer = io.BytesIO()
    S      = pdf_styles()
    now    = datetime.now()

    doc = SimpleDocTemplate(buffer, pagesize=A4,
                            rightMargin=1.8*cm, leftMargin=1.8*cm,
                            topMargin=1.5*cm,  bottomMargin=2*cm)
    PW = A4[0] - 3.6*cm
    story = []

    # ── HEADER ────────────────────────────────────────────────────────────────
    hdr = Table([[
        Paragraph("Rapport Phytosanitaire AgriSmart", S['title']),
        Paragraph(f"Genere le {now.strftime('%d/%m/%Y a %H:%M')}<br/>"
                  "Systeme de surveillance agricole intelligent", S['subtitle']),
    ]], colWidths=[PW*0.55, PW*0.45])
    hdr.setStyle(TableStyle([
        ('BACKGROUND', (0,0),(-1,-1), C_GREEN_MED),
        ('PADDING',    (0,0),(-1,-1), 14),
        ('VALIGN',     (0,0),(-1,-1), 'MIDDLE'),
    ]))
    story += [hdr, Spacer(1,14)]

    # ── KPIs ──────────────────────────────────────────────────────────────────
    story.append(Paragraph("Resume Executif", S['section']))
    story.append(HRFlowable(width=PW, thickness=1.5, color=C_GREEN_MED, spaceAfter=8))

    crit   = [a for a in alerts if a.get('severity') == 'critical' or a.get('type') == 'disease']
    warn   = [a for a in alerts if a.get('severity') == 'warning']
    dis    = [a for a in alerts if a.get('type') == 'disease']
    aff_pc = list({a.get('parcelId','') for a in alerts})

    def kpi(val, lbl, col):
        return Paragraph(f"<b><font size='18' color='#{col.hexval()[2:]}'>{val}</font></b>"
                         f"<br/><font size='8' color='grey'>{lbl}</font>", S['body'])

    kpi_t = Table([[kpi(len(crit), "Alertes critiques",   C_RED),
                    kpi(len(warn), "Avertissements",       C_ORANGE),
                    kpi(len(parcels), "Parcelles",         C_GREEN_MED),
                    kpi(len(dis),  "Risques maladie",      C_BLUE)]],
                  colWidths=[PW/4]*4)
    kpi_t.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(0,0), C_RED_BG),
        ('BACKGROUND',(1,0),(1,0), C_ORANGE_BG),
        ('BACKGROUND',(2,0),(2,0), C_GREEN_BG),
        ('BACKGROUND',(3,0),(3,0), C_BLUE_BG),
        ('ALIGN',     (0,0),(-1,-1),'CENTER'),
        ('VALIGN',    (0,0),(-1,-1),'MIDDLE'),
        ('PADDING',   (0,0),(-1,-1), 12),
        ('GRID',      (0,0),(-1,-1), 0.4, C_GREY_BORDER),
    ]))
    story += [kpi_t, Spacer(1,14)]

    # ── PARCELLES ─────────────────────────────────────────────────────────────
    story.append(Paragraph("Etat des Parcelles", S['section']))
    story.append(HRFlowable(width=PW, thickness=1.5, color=C_GREEN_MED, spaceAfter=8))

    p_rows = [["Parcelle","Culture","Surface (ha)","Humidite sol","pH","Statut"]]
    for p in parcels:
        sp   = p.get('soilParams', {})
        stxt, _ = STATUS_FR.get(p.get('status',''), ('Inconnu', C_GREY))
        p_rows.append([p.get('name','-'), p.get('crop','-'),
                       str(p.get('areaha','-')),
                       f"{sp.get('humidity','-')}%",
                       str(sp.get('ph','-')), stxt])

    pt = Table(p_rows, colWidths=[PW*f for f in [0.22,0.18,0.14,0.16,0.10,0.20]])
    ps = [('BACKGROUND',(0,0),(-1,0),C_GREEN_MED),
          ('TEXTCOLOR', (0,0),(-1,0),C_WHITE),
          ('FONTNAME',  (0,0),(-1,0),'Helvetica-Bold'),
          ('FONTSIZE',  (0,0),(-1,-1),9),
          ('ROWBACKGROUNDS',(0,1),(-1,-1),[C_WHITE,C_GREEN_ROW]),
          ('GRID',      (0,0),(-1,-1),0.4,C_GREY_BORDER),
          ('PADDING',   (0,0),(-1,-1),7),
          ('ALIGN',     (2,0),(4,-1),'CENTER'),
          ('VALIGN',    (0,0),(-1,-1),'MIDDLE')]
    for i,p in enumerate(parcels,1):
        _, sc = STATUS_FR.get(p.get('status',''),('',C_GREY))
        ps += [('TEXTCOLOR',(5,i),(5,i),sc),('FONTNAME',(5,i),(5,i),'Helvetica-Bold')]
    pt.setStyle(TableStyle(ps))
    story += [pt, Spacer(1,14)]

    # ── RISQUES PAR PARCELLE ──────────────────────────────────────────────────
    story.append(Paragraph("Analyse des Risques Phytosanitaires", S['section']))
    story.append(HRFlowable(width=PW, thickness=1.5, color=C_GREEN_MED, spaceAfter=8))

    sev_scores = {'critical':85,'warning':55,'info':20,
                  'disease':80,'drought':75,'nutrient':50,'harvest':15}
    alert_by_parcel = {}
    for a in alerts:
        alert_by_parcel.setdefault(a.get('parcelId','unknown'), []).append(a)
    parcel_map = {p.get('id', str(p.get('_id',''))): p for p in parcels}

    for pid, p_alerts in alert_by_parcel.items():
        p      = parcel_map.get(pid, {})
        sp     = p.get('soilParams', {})
        risk_pct = max(sev_scores.get(a.get('severity', a.get('type','')), 30) for a in p_alerts)

        block = []

        # Titre
        tt = Table([[
            Paragraph(f"<b>{p.get('name', pid)}</b>  —  Culture : {p.get('crop','-')}", S['bold']),
            Paragraph(f"Humidite : {sp.get('humidity','-')}%  |  "
                      f"pH : {sp.get('ph','-')}  |  "
                      f"Fertilite : {sp.get('fertility','-')}%", S['small']),
        ]], colWidths=[PW*0.55, PW*0.45])
        tt.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),C_GREEN_BG),
                                 ('PADDING',(0,0),(-1,-1),8),
                                 ('VALIGN',(0,0),(-1,-1),'MIDDLE')]))
        block += [tt, Spacer(1,4)]

        # Barre risque
        bt = Table([[Paragraph("Niveau de risque :", S['small']),
                     risk_bar(risk_pct, width=PW*0.60)]],
                   colWidths=[PW*0.25, PW*0.75])
        bt.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'MIDDLE'),
                                 ('PADDING',(0,0),(-1,-1),4)]))
        block += [bt, Spacer(1,6)]

        # Alertes
        a_rows = [["Type","Severite","Message","Date"]]
        for a in p_alerts:
            sev = a.get('severity', a.get('type','-'))
            ts  = a.get('timestamp', '-')
            try:
                ts = datetime.fromisoformat(ts.replace('Z','+00:00')).strftime('%d/%m/%Y')
            except Exception:
                pass
            a_rows.append([a.get('type','-').upper(),
                           SEVERITY_MAP.get(sev,('?',C_GREY,C_GREY_LIGHT))[0],
                           Paragraph(a.get('message','-'), S['alert_msg']),
                           ts])

        at = Table(a_rows, colWidths=[PW*f for f in [0.12,0.13,0.58,0.17]])
        as_ = [('BACKGROUND',(0,0),(-1,0),C_GREEN_LIGHT),
               ('TEXTCOLOR', (0,0),(-1,0),C_WHITE),
               ('FONTNAME',  (0,0),(-1,0),'Helvetica-Bold'),
               ('FONTSIZE',  (0,0),(-1,-1),8),
               ('GRID',      (0,0),(-1,-1),0.3,C_GREY_BORDER),
               ('PADDING',   (0,0),(-1,-1),5),
               ('VALIGN',    (0,0),(-1,-1),'MIDDLE'),
               ('ROWBACKGROUNDS',(0,1),(-1,-1),[C_WHITE,C_GREY_LIGHT])]
        for i,a in enumerate(p_alerts,1):
            tc,_ = SEVERITY_MAP.get(a.get('severity',a.get('type','')),('?',C_GREY,C_GREY_LIGHT))[1:]
            as_ += [('TEXTCOLOR',(1,i),(1,i),tc),('FONTNAME',(1,i),(1,i),'Helvetica-Bold')]
        at.setStyle(TableStyle(as_))
        block += [at, Spacer(1,10)]

        story.append(KeepTogether(block))

    # ── RECOMMANDATIONS ───────────────────────────────────────────────────────
    story.append(PageBreak())
    story.append(Paragraph("Recommandations Experts", S['section']))
    story.append(HRFlowable(width=PW, thickness=1.5, color=C_GREEN_MED, spaceAfter=8))

    for r in recommendations:
        prio = r.get('priority','medium')
        plbl, pc, pbg = PRIO_MAP.get(prio, ('?', C_GREY, C_GREY_LIGHT))
        pid  = r.get('parcelId','')
        p    = parcel_map.get(pid, {})

        left = Table([
            [Paragraph(f"<b><font color='#{pc.hexval()[2:]}'>{plbl}</font></b>", S['small'])],
            [Paragraph(f"<b>{r.get('title','Recommandation')}</b>", S['bold'])],
            [Paragraph(f"Parcelle : {p.get('name',pid)}  |  "
                       f"Confiance IA : {r.get('aiConfidence','-')}%", S['small'])],
        ], colWidths=[PW*0.48])

        right = Table([[Paragraph(r.get('detail','-'), S['reco'])]],
                      colWidths=[PW*0.48])

        rt = Table([[left, right]], colWidths=[PW*0.48, PW*0.48],
                   spaceBefore=4, spaceAfter=4)
        rt.setStyle(TableStyle([
            ('BACKGROUND',(0,0),(0,0), pbg),
            ('BACKGROUND',(1,0),(1,0), C_GREEN_BG),
            ('VALIGN',    (0,0),(-1,-1),'TOP'),
            ('PADDING',   (0,0),(-1,-1),10),
            ('GRID',      (0,0),(-1,-1),0.5,C_GREY_BORDER),
        ]))
        story += [rt, Spacer(1,6)]

    # ── SYNTHESE ──────────────────────────────────────────────────────────────
    story += [Spacer(1,10),
              Paragraph("Synthese et Conclusion", S['section']),
              HRFlowable(width=PW, thickness=1.5, color=C_GREEN_MED, spaceAfter=8)]

    unresolved = [a for a in alerts if not a.get('resolved', False)]
    high_reco  = [r for r in recommendations if r.get('priority') == 'high']

    ct = Table([
        ["Alertes non resolues",        str(len(unresolved))],
        ["Actions haute priorite",      str(len(high_reco))],
        ["Parcelles necessitant suivi", str(len(aff_pc))],
        ["Prochaine inspection",        "Dans 7 jours (recommande)"],
    ], colWidths=[PW*0.55, PW*0.45])
    ct.setStyle(TableStyle([
        ('FONTSIZE',       (0,0),(-1,-1),10),
        ('ROWBACKGROUNDS', (0,0),(-1,-1),[C_GREY_LIGHT,C_WHITE]),
        ('GRID',           (0,0),(-1,-1),0.4,C_GREY_BORDER),
        ('PADDING',        (0,0),(-1,-1),8),
        ('FONTNAME',       (0,0),(0,-1),'Helvetica-Bold'),
        ('TEXTCOLOR',      (0,0),(0,-1), C_GREEN_DARK),
    ]))
    story.append(ct)

    # ── FOOTER ────────────────────────────────────────────────────────────────
    story += [Spacer(1,20),
              HRFlowable(width=PW, thickness=0.5, color=C_GREY_BORDER),
              Paragraph(f"AgriSmart — Rapport genere automatiquement le "
                        f"{now.strftime('%d/%m/%Y a %H:%M')} | "
                        "Ce document est confidentiel et destine aux experts agricoles.",
                        S['footer'])]

    doc.build(story)
    buffer.seek(0)
    return buffer

# ══════════════════════════════════════════════════════════════════════════════
#  ROUTES
# ══════════════════════════════════════════════════════════════════════════════

# ── Weather ───────────────────────────────────────────────────────────────────
@app.route("/weather", methods=["GET"])
def get_weather():
    try:
        url = (f"http://api.openweathermap.org/data/2.5/weather"
               f"?q={CITY}&appid={WEATHER_API_KEY}&units=metric&lang=fr")
        res  = requests.get(url, timeout=5)
        data = res.json()
        if res.status_code != 200:
            return jsonify({"error": "Impossible de recuperer la meteo"}), res.status_code
        return jsonify({"city": CITY,
                        "temperature":  data["main"]["temp"],
                        "humidity":     data["main"]["humidity"],
                        "description":  data["weather"][0]["description"],
                        "wind_speed":   data["wind"]["speed"],
                        "feels_like":   data["main"]["feels_like"]})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ── Predict risk ──────────────────────────────────────────────────────────────
@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.json
        if not data:
            return jsonify({"error": "donnees requises"}), 400
        result = analyze_climate_soil_risk(
            data.get("crop",""),
            float(data.get("temperature", 28)),
            float(data.get("humidity",    50)),
            float(data.get("soilMoisture",45)),
            float(data.get("ph",          6.5)))
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ── Disease image ─────────────────────────────────────────────────────────────
@app.route("/api/disease-image-analyze", methods=["POST"])
def analyze_disease_image():
    try:
        if "image" not in request.files:
            return jsonify({"error": "Image requise"}), 400
        image_file = request.files["image"]
        if image_file.filename == "":
            return jsonify({"error": "Nom de fichier invalide"}), 400
        batch      = prepare_disease_image(image_file)
        prediction = get_disease_image_model().predict(batch, verbose=0)[0]
        class_index = int(np.argmax(prediction))
        confidence  = float(prediction[class_index])
        classes     = get_disease_classes()
        raw_label   = classes.get(class_index, f"Classe {class_index}")
        label       = format_disease_label(raw_label)
        is_healthy  = "healthy" in raw_label.lower()
        top_indices = np.argsort(prediction)[-3:][::-1]
        top_predictions = [{"label": format_disease_label(classes.get(int(i), f"Classe {int(i)}")),
                             "confidence": float(prediction[i])} for i in top_indices]
        return jsonify({"label": label, "raw_label": raw_label,
                        "status": "healthy" if is_healthy else "anomaly",
                        "confidence": confidence,
                        "anomaly_probability": 0.0 if is_healthy else confidence,
                        "class_index": class_index,
                        "top_predictions": top_predictions})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ── MongoDB health ────────────────────────────────────────────────────────────
@app.route("/mongo/health", methods=["GET"])
def mongo_health():
    try:
        mongo_client.admin.command("ping")
        return jsonify({"status": "online", "database": MONGO_DB, "uri": MONGO_URI})
    except PyMongoError as e:
        return jsonify({"status": "offline", "error": str(e)}), 503

# ── CRUD basique ──────────────────────────────────────────────────────────────
@app.route("/users", methods=["GET"])
def get_users():
    users, err = mongo_find("users")
    if err:
        return jsonify({"error": err}), 503
    return jsonify([{k:v for k,v in u.items() if k != "password"} for u in users])

@app.route("/parcels", methods=["GET"])
def get_parcels():
    parcels, err = mongo_find("parcels")
    if err: return jsonify({"error": err}), 503
    return jsonify(parcels)

@app.route("/parcels", methods=["POST"])
def add_parcel():
    try:
        data = request.json
        if not data: return jsonify({"error": "donnees requises"}), 400
        db.parcels.insert_one(data)
        return jsonify({"status": "created"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/alerts", methods=["GET"])
def get_alerts():
    alerts, err = mongo_find("alerts")
    if err: return jsonify({"error": err}), 503
    return jsonify(alerts)

@app.route("/alerts", methods=["POST"])
def add_alert():
    try:
        data = request.json
        if not data: return jsonify({"error": "donnees requises"}), 400
        db.alerts.insert_one(data)
        return jsonify({"status": "created"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/alerts/<alert_id>/resolve', methods=['PATCH'])
def resolve_alert(alert_id):
    result = db.alerts.update_one({"id": alert_id}, {"$set": {"resolved": True}})
    if result.modified_count > 0:
        return jsonify({"status": "success"}), 200
    return jsonify({"status": "not_found"}), 404

@app.route("/recommendations", methods=["GET"])
def get_recommendations():
    recs, err = mongo_find("recommendations")
    if err: return jsonify({"error": err}), 503
    return jsonify(recs)

# ── Phyto report PDF ──────────────────────────────────────────────────────────
@app.route('/api/phyto-report', methods=['POST'])
def phyto_report():
    try:
        body       = request.get_json(silent=True) or {}
        parcel_ids = body.get('parcelIds')

        query = {'id': {'$in': parcel_ids}} if parcel_ids else {}
        parcels  = list(db.parcels.find(query))
        pid_list = [p.get('id', str(p['_id'])) for p in parcels]

        a_query         = {'parcelId': {'$in': pid_list}} if pid_list else {}
        alerts          = list(db.alerts.find(a_query))
        recommendations = list(db.recommendations.find(a_query))

        # Nettoyage ObjectId
        for col in [parcels, alerts, recommendations]:
            for d in col:
                d['_id'] = str(d['_id'])

        if not parcels and not alerts:
            return jsonify({"error": "Aucune donnee trouvee"}), 404

        pdf_buf  = build_phyto_pdf(parcels, alerts, recommendations)
        filename = f"rapport_phyto_{datetime.now().strftime('%Y%m%d_%H%M')}.pdf"
        return send_file(pdf_buf, mimetype='application/pdf',
                         as_attachment=True, download_name=filename)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

# ── Rapport parcelle générique (ancien endpoint conservé) ─────────────────────
@app.route('/api/generate-report', methods=['POST'])
def generate_report():
    try:
        data      = request.json
        parcel_id = data.get('parcelId')
        try:
            parcel_data = db.parcelles.find_one({"_id": ObjectId(parcel_id)})
        except Exception:
            parcel_data = db.parcelles.find_one({"_id": parcel_id})

        alerts_data = list(db.alerts.find({"parcelId": parcel_id}))
        for d in ([parcel_data] if parcel_data else []) + alerts_data:
            d['_id'] = str(d['_id'])

        parcels = [parcel_data] if parcel_data else []
        pdf_buf  = build_phyto_pdf(parcels, alerts_data, [])
        filename = f"rapport_{(parcel_data or {}).get('name','parcelle')}_{datetime.now().strftime('%Y%m%d')}.pdf"
        return send_file(pdf_buf, mimetype='application/pdf',
                         as_attachment=True, download_name=filename)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

# ── Seed ──────────────────────────────────────────────────────────────────────
@app.route("/seed", methods=["POST", "GET"])
def seed_database():
    try:
        mongo_client.admin.command("ping")
        for col in ["users","parcels","alerts","recommendations"]:
            db[col].delete_many({})

        users = [
            {"id":"u1","name":"Ahmed Ben Salah","role":"farmer","email":"ahmed@farm.tn","password":"demo","status":"active"},
            {"id":"u2","name":"Dr. Leila Mansour","role":"expert","email":"leila@agri.tn","password":"demo","status":"active"},
            {"id":"u3","name":"Admin Systeme","role":"admin","email":"admin@agri.tn","password":"demo","status":"active"},
        ]
        parcels = [
            {"id":"p1","name":"Parcelle Nord","crop":"Ble dur","areaha":4.2,
             "soilParams":{"humidity":38,"fertility":72,"type":"loamy","ph":6.8},
             "plantedDate":"2026-01-15","expectedHarvest":"2026-06-20","status":"growing",
             "irrigationSchedule":"Tous les 3 jours"},
            {"id":"p2","name":"Parcelle Sud","crop":"Olivier","areaha":6.8,
             "soilParams":{"humidity":21,"fertility":55,"type":"sandy","ph":7.2},
             "plantedDate":"2025-03-10","expectedHarvest":"2026-10-15","status":"alert",
             "irrigationSchedule":"Hebdomadaire"},
            {"id":"p3","name":"Parcelle Est","crop":"Tomate","areaha":1.5,
             "soilParams":{"humidity":62,"fertility":88,"type":"loamy","ph":6.5},
             "plantedDate":"2026-03-01","expectedHarvest":"2026-07-01","status":"growing",
             "irrigationSchedule":"Quotidien"},
            {"id":"p4","name":"Parcelle Ouest","crop":"Orge","areaha":3.1,
             "soilParams":{"humidity":45,"fertility":60,"type":"clay","ph":7.0},
             "plantedDate":"2026-02-01","expectedHarvest":"2026-07-10","status":"harvesting"},
        ]
        alerts = [
            {"id":"a1","parcelId":"p2","type":"drought","severity":"critical",
             "message":"Humidite du sol critique (21%) dans Parcelle Sud. Irrigation urgente recommandee.",
             "timestamp":"2026-05-24T08:00:00Z","resolved":False},
            {"id":"a2","parcelId":"p1","type":"nutrient","severity":"warning",
             "message":"Carence en azote detectee dans Parcelle Nord. Fertilisation adaptee conseillee.",
             "timestamp":"2026-05-23T14:30:00Z","resolved":False},
            {"id":"a3","parcelId":"p4","type":"harvest","severity":"info",
             "message":"Parcelle Ouest: recolte prevue dans 16 jours. Preparer les equipements.",
             "timestamp":"2026-05-24T06:00:00Z","resolved":False},
            {"id":"a4","parcelId":"p3","type":"disease","severity":"warning",
             "message":"Risque de mildiou detecte sur Parcelle Est (humidite elevee + temperatures douces).",
             "timestamp":"2026-05-22T09:00:00Z","resolved":False},
        ]
        recommendations = [
            {"id":"r1","parcelId":"p2","type":"irrigation","priority":"high",
             "title":"Irrigation immediate requise",
             "detail":"L'humidite du sol est a 21%, bien en dessous du seuil critique de 30% pour l'olivier. Appliquer 35mm d'eau des maintenant.",
             "generatedAt":"2026-05-24T08:01:00Z","aiConfidence":94},
            {"id":"r2","parcelId":"p1","type":"fertilization","priority":"medium",
             "title":"Fertilisation azotee recommandee",
             "detail":"Apporter 80 kg/ha d'uree (46% N) en deux fractions pour corriger la carence detectee.",
             "generatedAt":"2026-05-23T14:35:00Z","aiConfidence":87},
            {"id":"r3","parcelId":"p3","type":"disease_prevention","priority":"medium",
             "title":"Prevention mildiou - Tomate",
             "detail":"Appliquer un fongicide preventif a base de cuivre avant les pluies prevues.",
             "generatedAt":"2026-05-22T09:05:00Z","aiConfidence":79},
            {"id":"r4","parcelId":"p4","type":"harvest","priority":"low",
             "title":"Planifier la recolte de l'orge",
             "detail":"Programmer la moissonneuse-batteuse et surveiller le taux d'humidite des grains.",
             "generatedAt":"2026-05-24T06:05:00Z","aiConfidence":91},
        ]

        db.users.insert_many(users)
        db.parcels.insert_many(parcels)
        db.alerts.insert_many(alerts)
        db.recommendations.insert_many(recommendations)

        return jsonify({"status":"seeded","database":MONGO_DB,
                        "users":len(users),"parcels":len(parcels),
                        "alerts":len(alerts),"recommendations":len(recommendations)})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ══════════════════════════════════════════════════════════════════════════════
if __name__ == "__main__":
    print("AgriSmart AI Server running on port 5001...")
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
    app.run(host="0.0.0.0", port=5001, debug=True)