/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Cloud, 
  CloudRain, 
  CloudSnow, 
  CloudLightning, 
  Sun, 
  Wind, 
  Droplets, 
  Navigation, 
  Thermometer,
  Clock,
  Sparkles,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface WeatherData {
  temp: number;
  condition: string;
  conditionCode: number;
  windSpeed: number;
  humidity: number;
  locationName: string;
  time: string;
}

export default function App() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [suggestion, setSuggestion] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchWeather = useCallback(async (lat: number, lon: number) => {
    try {
      // Fetch weather from Open-Meteo
      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,relativehumidity_2m,windspeed_10m`
      );
      const data = await weatherRes.json();
      
      if (!data.current_weather) throw new Error("Weather data unavailable");

      const curr = data.current_weather;
      
      // Attempt to reverse geocode for a location name (simple approximation or use a free service)
      // For this app, we'll just use coordinates if geocoding fails, or a generic "Current Location"
      let locationName = "Current Location";
      try {
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`);
        const geoData = await geoRes.json();
        locationName = geoData.address.city || geoData.address.town || geoData.address.village || geoData.display_name.split(',')[0];
      } catch {
        // Fallback to coordinates
        locationName = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
      }

      const weatherData: WeatherData = {
        temp: curr.temperature,
        condition: getWeatherCondition(curr.weathercode),
        conditionCode: curr.weathercode,
        windSpeed: curr.windspeed,
        humidity: data.hourly.relativehumidity_2m[0], // approximate current humidity
        locationName,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setWeather(weatherData);
      getAISuggestion(weatherData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch weather");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const getAISuggestion = async (data: WeatherData) => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Today's weather in ${data.locationName} is ${data.temp}°C and is described as ${data.condition}. 
        Provide a very short, friendly 1-sentence clothing suggestion or tip for today.`,
      });
      setSuggestion(response.text || "Have a great day!");
    } catch (err) {
      console.error("AI Error:", err);
      // Fallback
      setSuggestion("Dress comfortably for the current weather!");
    }
  };

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather(position.coords.latitude, position.coords.longitude);
        },
        (err) => {
          setError("Location access denied. Please enable location to see your weather.");
          setLoading(false);
        }
      );
    } else {
      setError("Geolocation is not supported by your browser.");
      setLoading(false);
    }
  }, [fetchWeather]);

  const toggleUnit = () => setUnit(unit === 'C' ? 'F' : 'C');
  
  const convertTemp = (temp: number) => {
    if (unit === 'F') return (temp * 9/5) + 32;
    return temp;
  };

  const refresh = () => {
    if (weather) {
      setIsRefreshing(true);
      navigator.geolocation.getCurrentPosition((pos) => {
        fetchWeather(pos.coords.latitude, pos.coords.longitude);
      });
    }
  };

  const getWeatherIcon = (code: number) => {
    if (code === 0) return <Sun className="w-16 h-16 text-yellow-400" />;
    if (code <= 3) return <Cloud className="w-16 h-16 text-blue-300" />;
    if (code <= 48) return <Wind className="w-16 h-16 text-gray-400" />;
    if (code <= 67) return <CloudRain className="w-16 h-16 text-blue-500" />;
    if (code <= 77) return <CloudSnow className="w-16 h-16 text-blue-100" />;
    if (code <= 82) return <CloudRain className="w-16 h-16 text-blue-600" />;
    if (code <= 99) return <CloudLightning className="w-16 h-16 text-purple-600" />;
    return <Cloud className="w-16 h-16 text-gray-400" />;
  };

  const getWeatherCondition = (code: number) => {
    if (code === 0) return "Clear Sky";
    if (code <= 3) return "Partly Cloudy";
    if (code <= 48) return "Foggy";
    if (code <= 67) return "Rainy";
    if (code <= 77) return "Snowy";
    if (code <= 82) return "Showers";
    if (code <= 99) return "Thunderstorm";
    return "Unknown";
  };

  const getBackgroundGradient = (code: number) => {
    if (code === 0) return "from-blue-400 to-amber-200";
    if (code <= 3) return "from-blue-500 to-blue-200";
    if (code <= 48) return "from-slate-400 to-slate-200";
    if (code <= 67) return "from-blue-700 to-sky-400";
    if (code <= 77) return "from-blue-100 to-white";
    if (code <= 99) return "from-indigo-800 to-purple-600";
    return "from-slate-600 to-slate-400";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 space-y-4">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
        >
          <RefreshCw className="w-12 h-12 text-blue-500" />
        </motion.div>
        <p className="text-slate-500 font-medium animate-pulse">Locating you...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center space-y-6"
        >
          <div className="flex justify-center">
            <AlertCircle className="w-16 h-16 text-red-400" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">Oops!</h2>
          <p className="text-slate-600">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full py-4 bg-blue-600 text-white rounded-2xl font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
          >
            Try Again
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-gradient-to-br ${weather ? getBackgroundGradient(weather.conditionCode) : 'from-slate-100 to-slate-300'} p-4 md:p-8 flex items-center justify-center`}>
      <AnimatePresence mode="wait">
        {weather && (
          <motion.div
            key="weather-card"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="w-full max-w-lg bg-white/80 backdrop-blur-3xl rounded-[2.5rem] shadow-2xl shadow-blue-900/10 overflow-hidden relative"
          >
            {/* Top Bar */}
            <div className="p-8 flex justify-between items-start">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-800">
                  <Navigation className="w-4 h-4 fill-blue-500 text-blue-500" />
                  <span className="font-bold text-lg tracking-tight">{weather.locationName}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-500 text-sm">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Last updated: {weather.time}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={refresh}
                  className="p-3 bg-white rounded-2xl shadow-sm text-slate-600 hover:text-blue-500 transition-colors"
                >
                  <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
                </motion.button>
                <button 
                  onClick={toggleUnit}
                  className="px-4 py-2 bg-slate-800 text-white rounded-2xl font-bold transition-all hover:bg-slate-700 active:scale-95 shadow-lg shadow-slate-200"
                >
                  °{unit}
                </button>
              </div>
            </div>

            {/* Main Weather Display */}
            <div className="px-8 pb-10 text-center flex flex-col items-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="mb-6"
              >
                {getWeatherIcon(weather.conditionCode)}
              </motion.div>
              
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="space-y-1"
              >
                <h1 className="text-8xl font-black text-slate-900 tracking-tighter tabular-nums">
                  {Math.round(convertTemp(weather.temp))}°
                </h1>
                <p className="text-2xl font-medium text-slate-600 capitalize">{weather.condition}</p>
              </motion.div>
            </div>

            {/* Stats Grid */}
            <div className="p-8 bg-slate-50/50 flex justify-between items-center">
              <div className="flex flex-col items-center gap-1">
                <div className="p-3 bg-blue-100 rounded-2xl text-blue-600">
                  <Droplets className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-400 tracking-widest uppercase mt-2">Humidity</span>
                <span className="text-lg font-black text-slate-800">{weather.humidity}%</span>
              </div>
              
              <div className="w-px h-12 bg-slate-200" />
              
              <div className="flex flex-col items-center gap-1">
                <div className="p-3 bg-amber-100 rounded-2xl text-amber-600">
                  <Wind className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-400 tracking-widest uppercase mt-2">Wind</span>
                <span className="text-lg font-black text-slate-800">{Math.round(weather.windSpeed)} km/h</span>
              </div>

              <div className="w-px h-12 bg-slate-200" />

              <div className="flex flex-col items-center gap-1">
                <div className="p-3 bg-rose-100 rounded-2xl text-rose-600">
                  <Thermometer className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-400 tracking-widest uppercase mt-2">Feels</span>
                <span className="text-lg font-black text-slate-800">{Math.round(convertTemp(weather.temp - 1))}°</span>
              </div>
            </div>

            {/* AI Insight Section */}
            {suggestion && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="p-6 m-6 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-[2rem] text-white overflow-hidden relative"
              >
                <div className="relative z-10 flex gap-4 items-center">
                  <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-sm">
                    <Sparkles className="w-6 h-6 text-yellow-200 fill-yellow-200/20" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-bold tracking-[0.2em] uppercase opacity-70">SkyCast Intelligence</p>
                    <p className="text-sm font-medium leading-relaxed">{suggestion}</p>
                  </div>
                </div>
                {/* Decorative blob */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl transform translate-x-10 -translate-y-10" />
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
