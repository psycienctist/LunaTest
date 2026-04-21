import React, { useEffect, useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  StatusBar,
  RefreshControl,
  Dimensions,
  TextInput,
  TouchableOpacity,
  Modal,
} from 'react-native';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

interface MoonData {
  phase: number;
  phase_name: string;
  illumination: number;
  age: number;
  moonrise: string | null;
  moonset: string | null;
  timestamp: string;
}

const ZODIAC_SIGNS = [
  { name: 'Aries', symbol: '♈' },
  { name: 'Taurus', symbol: '♉' },
  { name: 'Gemini', symbol: '♊' },
  { name: 'Cancer', symbol: '♋' },
  { name: 'Leo', symbol: '♌' },
  { name: 'Virgo', symbol: '♍' },
  { name: 'Libra', symbol: '♎' },
  { name: 'Scorpio', symbol: '♏' },
  { name: 'Sagittarius', symbol: '♐' },
  { name: 'Capricorn', symbol: '♑' },
  { name: 'Aquarius', symbol: '♒' },
  { name: 'Pisces', symbol: '♓' },
];

const PHASE_EMOJI_MAP: { [key: string]: string } = {
  'New Moon': '🌑',
  'Waxing Crescent': '🌒',
  'First Quarter': '🌓',
  'Waxing Gibbous': '🌔',
  'Full Moon': '🌕',
  'Waning Gibbous': '🌖',
  'Last Quarter': '🌗',
  'Waning Crescent': '🌘',
};

export default function Home() {
  const [moonData, setMoonData] = useState<MoonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  const [showBirthModal, setShowBirthModal] = useState(false);
  const [nextFullMoon, setNextFullMoon] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0 });

  useEffect(() => {
    fetchMoonData();
    loadBirthDate();
    calculateNextFullMoon();
  }, []);

  useEffect(() => {
    if (nextFullMoon) {
      const interval = setInterval(() => {
        updateCountdown();
      }, 60000); // Update every minute
      updateCountdown();
      return () => clearInterval(interval);
    }
  }, [nextFullMoon]);

  const loadBirthDate = async () => {
    try {
      const stored = await AsyncStorage.getItem('birth_date');
      if (stored) {
        setBirthDate(new Date(stored));
      } else {
        setShowBirthModal(true);
      }
    } catch (err) {
      console.error('Error loading birth date:', err);
    }
  };

  const saveBirthDate = async (date: Date) => {
    try {
      await AsyncStorage.setItem('birth_date', date.toISOString());
      setBirthDate(date);
      setShowBirthModal(false);
    } catch (err) {
      console.error('Error saving birth date:', err);
    }
  };

  const calculateNextFullMoon = () => {
    // Approximate full moon calculation
    const now = new Date();
    const lunarCycle = 29.53059; // days
    const knownFullMoon = new Date('2026-01-13'); // A known full moon
    const daysSinceKnown = (now.getTime() - knownFullMoon.getTime()) / (1000 * 60 * 60 * 24);
    const cyclesSince = Math.floor(daysSinceKnown / lunarCycle);
    const daysInCurrentCycle = daysSinceKnown % lunarCycle;
    const daysUntilNext = lunarCycle - daysInCurrentCycle;
    
    const nextFull = new Date(now.getTime() + daysUntilNext * 24 * 60 * 60 * 1000);
    setNextFullMoon(nextFull);
  };

  const updateCountdown = () => {
    if (!nextFullMoon) return;
    
    const now = new Date();
    const diff = nextFullMoon.getTime() - now.getTime();
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    setCountdown({ days, hours, mins });
  };

  const fetchMoonData = async () => {
    try {
      setLoading(true);
      let latitude = 37.7749;
      let longitude = -122.4194;

      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          latitude = location.coords.latitude;
          longitude = location.coords.longitude;
        }
      } catch (err) {
        console.log('Using default location');
      }

      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/moon-data`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ latitude, longitude }),
      });

      if (response.ok) {
        const data = await response.json();
        setMoonData(data);
      }
    } catch (err) {
      console.error('Error fetching moon data:', err);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMoonData();
    setRefreshing(false);
  };

  const getZodiacSign = (date: Date): { name: string; symbol: string } => {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    
    if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return ZODIAC_SIGNS[0];
    if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return ZODIAC_SIGNS[1];
    if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return ZODIAC_SIGNS[2];
    if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return ZODIAC_SIGNS[3];
    if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return ZODIAC_SIGNS[4];
    if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return ZODIAC_SIGNS[5];
    if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return ZODIAC_SIGNS[6];
    if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return ZODIAC_SIGNS[7];
    if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return ZODIAC_SIGNS[8];
    if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return ZODIAC_SIGNS[9];
    if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return ZODIAC_SIGNS[10];
    return ZODIAC_SIGNS[11];
  };

  const getFullMoonsLived = (birth: Date): number => {
    const now = new Date();
    const days = (now.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24);
    return Math.floor(days / 29.53059);
  };

  const getForecast = (): { aspect: string; message: string } => {
    const forecasts = [
      { aspect: 'TRINE', message: 'Harmony! Today\'s cosmic tide flows perfectly with you.' },
      { aspect: 'SQUARE', message: 'Tension in the air. The universe is pushing you to grow.' },
      { aspect: 'OPPOSITION', message: 'Emotions might feel like a tug-of-war. Balance yourself.' },
      { aspect: 'CONJUNCTION', message: 'High intuition today. Your birth rhythm is peaking.' },
      { aspect: 'SEXTILE', message: 'Opportunities abound. The stars align in your favor.' },
    ];
    
    return forecasts[Math.floor(Math.random() * forecasts.length)];
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#bc8cff" />
      </View>
    );
  }

  if (!moonData) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <Text style={styles.errorText}>Failed to load moon data</Text>
      </View>
    );
  }

  const sunSign = birthDate ? getZodiacSign(birthDate) : { name: 'Unknown', symbol: '?' };
  const fullMoons = birthDate ? getFullMoonsLived(birthDate) : 0;
  const forecast = getForecast();
  const phaseEmoji = PHASE_EMOJI_MAP[moonData.phase_name] || '🌙';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#bc8cff"
            colors={['#bc8cff']}
          />
        }
      >
        {/* Header Card */}
        <View style={styles.headerCard}>
          <Text style={styles.moonEmoji}>🌙</Text>
          <Text style={styles.titleMain}>LUNATICK</Text>
          <Text style={styles.subtitle}>MOON MONITOR</Text>
          
          {/* Countdown */}
          <Text style={styles.countdownLabel}>NEXT FULL MOON</Text>
          <View style={styles.countdownRow}>
            <View style={styles.countdownBox}>
              <Text style={styles.countdownNumber}>{countdown.days}</Text>
              <Text style={styles.countdownUnit}>DAYS</Text>
            </View>
            <View style={styles.countdownBox}>
              <Text style={styles.countdownNumber}>{countdown.hours}</Text>
              <Text style={styles.countdownUnit}>HOURS</Text>
            </View>
            <View style={styles.countdownBox}>
              <Text style={styles.countdownNumber}>{countdown.mins}</Text>
              <Text style={styles.countdownUnit}>MINS</Text>
            </View>
          </View>
        </View>

        {/* Cosmic Chart */}
        <View style={styles.cosmicCard}>
          <Text style={styles.cosmicTitle}>YOUR COSMIC CHART</Text>
          
          <View style={styles.cosmicRow}>
            <View style={styles.cosmicItem}>
              <Text style={styles.cosmicLabel}>SUN SIGN</Text>
              <Text style={styles.cosmicValue}>{sunSign.symbol} {sunSign.name}</Text>
            </View>
            
            <View style={styles.cosmicItem}>
              <Text style={styles.cosmicLabel}>MOON SIGN</Text>
              <Text style={styles.cosmicValue}>{sunSign.symbol} {sunSign.name}</Text>
            </View>
            
            <View style={styles.cosmicItem}>
              <Text style={styles.cosmicLabel}>LUNAR PHASE</Text>
              <Text style={styles.cosmicValue}>{phaseEmoji}</Text>
            </View>
            
            <View style={styles.cosmicItem}>
              <Text style={styles.cosmicLabel}>FULL MOONS</Text>
              <Text style={styles.cosmicValue}>{fullMoons}</Text>
            </View>
          </View>

          {/* Forecast */}
          <TouchableOpacity onPress={() => setShowBirthModal(true)}>
            <View style={styles.forecastBox}>
              <Text style={styles.forecastAspect}>✨ {forecast.aspect} FORECAST</Text>
              <Text style={styles.forecastMessage}>{forecast.message}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Phase Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>PHASE</Text>
            <Text style={styles.statEmoji}>{phaseEmoji}</Text>
            <Text style={styles.statName}>{moonData.phase_name.toUpperCase()}</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>GLOW</Text>
            <Text style={styles.statValue}>{moonData.illumination}%</Text>
            <Text style={styles.statUnit}>SURFACE</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>AGE</Text>
            <Text style={styles.statValue}>{moonData.age.toFixed(1)}d</Text>
            <Text style={styles.statUnit}>CYCLE</Text>
          </View>
        </View>

        <Text style={styles.footer}>Pull down to refresh</Text>
      </ScrollView>

      {/* Birth Date Modal */}
      <Modal
        visible={showBirthModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBirthModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Set Your Birth Date</Text>
            <Text style={styles.modalText}>This helps calculate your cosmic chart</Text>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => {
                saveBirthDate(new Date('1990-01-01'));
              }}
            >
              <Text style={styles.modalButtonText}>Set Default (Jan 1, 1990)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.modalButtonSecondary]}
              onPress={() => setShowBirthModal(false)}
            >
              <Text style={[styles.modalButtonText, { color: '#8a8a8a' }]}>Skip for Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070a',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  headerCard: {
    backgroundColor: 'rgba(31, 16, 64, 0.6)',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#6b5b95',
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  moonEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  titleMain: {
    fontSize: 42,
    fontWeight: '900',
    color: '#bc8cff',
    letterSpacing: 8,
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8a8a8a',
    letterSpacing: 4,
    marginBottom: 24,
  },
  countdownLabel: {
    fontSize: 12,
    color: '#8a8a8a',
    letterSpacing: 3,
    marginBottom: 12,
  },
  countdownRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    justifyContent: 'center',
  },
  countdownBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 12,
    padding: 16,
    minWidth: 90,
    alignItems: 'center',
  },
  countdownNumber: {
    fontSize: 36,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  countdownUnit: {
    fontSize: 10,
    color: '#8a8a8a',
    letterSpacing: 1,
  },
  cosmicCard: {
    backgroundColor: 'rgba(13, 31, 60, 0.6)',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#1f6feb',
    padding: 20,
    marginBottom: 16,
  },
  cosmicTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#58a6ff',
    letterSpacing: 3,
    textAlign: 'center',
    marginBottom: 16,
  },
  cosmicRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  cosmicItem: {
    alignItems: 'center',
    minWidth: '22%',
  },
  cosmicLabel: {
    fontSize: 9,
    color: '#8a8a8a',
    marginBottom: 4,
    letterSpacing: 1,
  },
  cosmicValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  forecastBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1f6feb',
  },
  forecastAspect: {
    fontSize: 12,
    fontWeight: '700',
    color: '#58a6ff',
    marginBottom: 8,
    letterSpacing: 2,
  },
  forecastMessage: {
    fontSize: 14,
    color: '#e6edf3',
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(13, 17, 23, 0.8)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#30363d',
    padding: 16,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    color: '#8a8a8a',
    marginBottom: 8,
    letterSpacing: 1,
  },
  statEmoji: {
    fontSize: 32,
    marginBottom: 4,
  },
  statName: {
    fontSize: 9,
    color: '#c9d1d9',
    textAlign: 'center',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  statUnit: {
    fontSize: 9,
    color: '#8a8a8a',
  },
  footer: {
    fontSize: 11,
    color: '#484f58',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  errorText: {
    color: '#ff6b6b',
    textAlign: 'center',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#161b22',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#30363d',
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 14,
    color: '#8a8a8a',
    marginBottom: 24,
    textAlign: 'center',
  },
  modalButton: {
    backgroundColor: '#6b5b95',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  modalButtonSecondary: {
    backgroundColor: 'rgba(138, 138, 138, 0.2)',
  },
  modalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
