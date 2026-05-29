import ollama
import json
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)

CORS(app)

def ask_agricultural_agent(moisture, temp, humidity, location):
    """
    دالة التواصل مع Llama 3 عبر Ollama وتوليد استجابة بصيغة JSON منظمة
    """
    
    prompt = (
        f"The current soil moisture in {location} is {moisture}%, the temperature is {temp}°C, "
        f"and atmospheric humidity is {humidity}%. Decide if we should irrigate the olive trees or fertilize. "
        f"You MUST respond ONLY with a raw JSON object containing these exact keys: \n"
        f"\"status\": (\"danger\" for dry soil < 45%, \"warning\" for moderate dry, \"stable\" for good soil),\n"
        f"\"action\": (e.g., \"Irrigation Urgente\", \"Irrigation Modérée\", \"Aucune action\"),\n"
        f"\"quantity\": (e.g., \"25L/m²\", \"15L/m²\", \"0L\"),\n"
        f"\"reason\": (One short sentence in French explaining why based on the parameters).\n"
        f"Do not write any introductory or concluding text, just the raw JSON."
    )
    
    try:
      
        response = ollama.chat(
            model='llama3', 
            format='json',
            messages=[
                {
                    'role': 'system',
                    'content': 'You are an expert Agricultural AI Agent specialized in Tunisian olive farming. You always reply with raw structured JSON data without markdown blocks.',
                },
                {
                    'role': 'user',
                    'content': prompt,
                },
            ]
        )
        
        
        result_text = response['message']['content'].strip()
        ai_json = json.loads(result_text)
        return ai_json
        
    except Exception as e:
     
        print(f"AI Parsing Error, using rule-based fallback. Details: {str(e)}")
        
    
        if moisture < 45:
            return {
                "status": "danger",
                "action": "Irrigation Urgente",
                "quantity": "25L/m²",
                "reason": f"Le taux d'humidité est critique ({moisture}%) à {location}. Irrigation immédiate requise."
            }
        else:
            return {
                "status": "stable",
                "action": "Aucune action requise",
                "quantity": "0L",
                "reason": f"L'humidité du sol ({moisture}%) est suffisante pour le secteur de {location}."
            }

@app.route('/api/recommendation', methods=['POST'])
def get_recommendation():
    """
    الرابط (Endpoint) المحدث الذي يستقبل البيانات الحية من الـ Dashboard عبر React
    """
    try:
        data = request.json
        if not data:
            return jsonify({"status": "error", "message": "No data provided"}), 400
            
      
        location = data.get('zone_name', 'Gafsa')
        moisture = float(data.get('moisture', 50))
        temp = float(data.get('temperature', 25))
        humidity = float(data.get('humidity', 60))
        
        
        ai_analysis = ask_agricultural_agent(moisture, temp, humidity, location)
        
       
        return jsonify({
            "status": ai_analysis.get("status", "stable"),
            "action": ai_analysis.get("action", "Analyse en cours"),
            "quantity": ai_analysis.get("quantity", "0L"),
            "reason": ai_analysis.get("reason", ""),
            "agent_name": "Llama 3 Agricultural Agent"
        })
        
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == '__main__':
    print("---")
    print("🚀 AgriSmart AI Core Server is starting...")
    print("📍 Route Active: POST [http://127.0.0.1:5000/api/recommendation](http://127.0.0.1:5000/api/recommendation)")
    print("---")
    app.run(host='127.0.0.1', port=5000, debug=True)