import React, { useEffect, useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  StatusBar,
  Alert,
  Dimensions,
} from 'react-native';
import * as Location from 'expo-location';
import Svg, { Defs, RadialGradient, Stop, Circle, Ellipse } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width, height } = Dimensions.get('window');

interface MoonData {
  phase: number;
  phase_name: string;
  illumination: number;
  age: number;
  moonrise: string | null;
  moonset: string | null;
  timestamp: string;
}

const MoonVisualization = ({ phase, illumination }: { phase: number; illumination: number }) => {
  const moonSize = width * 0.6;
  const glowOpacity = useSharedValue(0.6);

  useEffect(() => {
    // Subtle pulsing glow animation
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const glowStyle = useAnimatedStyle(() => {
    return {
      opacity: glowOpacity.value,
    };
  });

  // Calculate shadow position based on phase
  // phase: 0 = new moon, 0.5 = full moon, 1 = new moon
  const getShadowPath = () => {
    const centerX = moonSize / 2;
    const centerY = moonSize / 2;
    const radius = moonSize / 2;

    if (phase < 0.5) {
      // Waxing (shadow on left, moving right)
      const shadowWidth = radius * 2 * (1 - phase * 2);
      return {
        cx: centerX - shadowWidth / 2,
        rx: shadowWidth / 2,
      };
    } else {
      // Waning (shadow on right, moving left)
      const shadowWidth = radius * 2 * ((phase - 0.5) * 2);
      return {
        cx: centerX + shadowWidth / 2,
        rx: shadowWidth / 2,
      };
    }
  };

  const shadow = getShadowPath();

  return (
    <View style={styles.moonContainer}>
      <Animated.View style={[styles.glowContainer, glowStyle]}>
        <Svg width={moonSize} height={moonSize}>
          <Defs>
            {/* Moon surface gradient - 3D effect */}
            <RadialGradient
              id="moonGradient"
              cx="40%"
              cy="40%"
              r="60%"
              fx="30%"
              fy="30%"
            >
              <Stop offset="0%" stopColor="#f0f0f0" stopOpacity="1" />
              <Stop offset="50%" stopColor="#d0d0d0" stopOpacity="1" />
              <Stop offset="100%" stopColor="#a0a0a0" stopOpacity="1" />
            </RadialGradient>

            {/* Shadow gradient */}
            <RadialGradient
              id="shadowGradient"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <Stop offset="0%" stopColor="#0a1128" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#0a1128" stopOpacity="0.7" />
            </RadialGradient>

            {/* Glow gradient */}
            <RadialGradient
              id="glowGradient"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <Stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
              <Stop offset="70%" stopColor="#c0c0c0" stopOpacity="0.2" />
              <Stop offset="100%" stopColor="#6b5b95" stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* Outer glow */}
          <Circle
            cx={moonSize / 2}
            cy={moonSize / 2}
            r={moonSize / 2}
            fill="url(#glowGradient)"
          />

          {/* Moon body */}
          <Circle
            cx={moonSize / 2}
            cy={moonSize / 2}
            r={(moonSize / 2) * 0.85}
            fill="url(#moonGradient)"
          />

          {/* Shadow overlay for phase */}
          {phase !== 0.5 && (
            <Ellipse
              cx={shadow.cx}
              cy={moonSize / 2}
              rx={shadow.rx}
              ry={(moonSize / 2) * 0.85}
              fill="url(#shadowGradient)"
            />
          )}
        </Svg>
      </Animated.View>
    </View>
  );
};

export default function Index() {
  const [moonData, setMoonData] = useState<MoonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMoonData();
  }, []);

  const fetchMoonData = async () => {
    try {
      setLoading(true);
      setError(null);

      let latitude = 37.7749; // Default: San Francisco
      let longitude = -122.4194;

      // Try to get actual location
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          latitude = location.coords.latitude;
          longitude = location.coords.longitude;
        }
      } catch (locationErr) {
        // If location fails, continue with default location
        console.log('Using default location');
      }

      // Fetch moon data from backend
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/moon-data`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude,
          longitude,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch moon data');
      }

      const data = await response.json();
      setMoonData(data);
    } catch (err) {
      console.error('Error fetching moon data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load moon data');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (isoString: string | null) => {
    if (!isoString) return 'N/A';
    
    const date = new Date(isoString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#c0c0c0" />
        <Text style={styles.loadingText}>Loading celestial data...</Text>
      </View>
    );
  }

  if (error || !moonData) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <Text style={styles.errorText}>{error || 'Failed to load moon data'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <Text style={styles.title}>Luna Tick</Text>

        {/* Moon Visualization */}
        <MoonVisualization phase={moonData.phase} illumination={moonData.illumination} />

        {/* Phase Name */}
        <Text style={styles.phaseName}>{moonData.phase_name}</Text>

        {/* Moon Details */}
        <View style={styles.detailsContainer}>
          <View style={styles.detailCard}>
            <Text style={styles.detailLabel}>Illumination</Text>
            <Text style={styles.detailValue}>{moonData.illumination}%</Text>
          </View>

          <View style={styles.detailCard}>
            <Text style={styles.detailLabel}>Moon Age</Text>
            <Text style={styles.detailValue}>{moonData.age} days</Text>
          </View>
        </View>

        {/* Moonrise and Moonset */}
        <View style={styles.timesContainer}>
          <View style={styles.timeCard}>
            <Text style={styles.timeLabel}>Moonrise</Text>
            <Text style={styles.timeValue}>{formatTime(moonData.moonrise)}</Text>
          </View>

          <View style={styles.timeDivider} />

          <View style={styles.timeCard}>
            <Text style={styles.timeLabel}>Moonset</Text>
            <Text style={styles.timeValue}>{formatTime(moonData.moonset)}</Text>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>Tracking the lunar cycle</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a1128',
  },
  scrollContent: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 36,
    fontWeight: '300',
    color: '#c0c0c0',
    marginBottom: 40,
    letterSpacing: 4,
  },
  moonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 32,
  },
  glowContainer: {
    shadowColor: '#c0c0c0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 40,
    elevation: 20,
  },
  phaseName: {
    fontSize: 28,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 24,
    marginBottom: 32,
    textAlign: 'center',
  },
  detailsContainer: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    marginBottom: 32,
    gap: 16,
  },
  detailCard: {
    flex: 1,
    backgroundColor: 'rgba(107, 91, 149, 0.15)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 14,
    color: '#8a8a8a',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  detailValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#c0c0c0',
  },
  timesContainer: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: 'rgba(107, 91, 149, 0.1)',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    alignItems: 'center',
    marginBottom: 40,
  },
  timeCard: {
    flex: 1,
    alignItems: 'center',
  },
  timeDivider: {
    width: 1,
    height: 60,
    backgroundColor: 'rgba(192, 192, 192, 0.3)',
    marginHorizontal: 16,
  },
  timeLabel: {
    fontSize: 14,
    color: '#8a8a8a',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  timeValue: {
    fontSize: 22,
    fontWeight: '600',
    color: '#ffffff',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#8a8a8a',
  },
  errorText: {
    fontSize: 16,
    color: '#ff6b6b',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  footer: {
    fontSize: 12,
    color: '#6b5b95',
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 16,
    letterSpacing: 2,
  },
});