// src/services/api.ts
import axios from 'axios';
import type { Alert, Parcel, Recommendation, User } from '../types.ts';

const API_BASE_URL = 'http://127.0.0.1:5001';

export const api = {
  fetchAllData: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/data`);
      return response.data;
    } catch (error) {
      console.error("Error fetching data from Flask:", error);
      throw error;
    }
  },

  logAction: async (actionData: any) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/history`, actionData);
      return response.data;
    } catch (error) {
      console.error("Error logging action to Flask:", error);
      throw error;
    }
  }
};

export async function fetchUsers(): Promise<User[]> {
  const res = await axios.get(`${API_BASE_URL}/users`);
  return res.data;
}

export async function fetchParcels(): Promise<Parcel[]> {
  const res = await axios.get(`${API_BASE_URL}/parcels`);
  return res.data;
}

export async function fetchAlerts(): Promise<Alert[]> {
  const res = await axios.get(`${API_BASE_URL}/alerts`);
  return res.data;
}

export async function fetchRecommendations(): Promise<Recommendation[]> {
  const res = await axios.get(`${API_BASE_URL}/recommendations`);
  return res.data;
}

export async function fetchMongoHealth(): Promise<{
  status: string;
  database: string;
  uri: string;
}> {
  const res = await axios.get(`${API_BASE_URL}/mongo/health`);
  return res.data;
}

export async function addParcel(parcel: Parcel): Promise<void> {
  await axios.post(`${API_BASE_URL}/parcels`, parcel);
}