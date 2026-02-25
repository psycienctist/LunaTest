import React, { useEffect, useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

interface DayData {
  date: Date;
  phase: number;
  phase_name: string;
  illumination: number;
  isToday: boolean;
}

const getMoonIcon = (phase: number): string => {
  if (phase < 0.033 || phase > 0.967) return 'moon-outline'; // New Moon
  if (phase < 0.216) return 'moon-outline'; // Waxing Crescent
  if (phase < 0.283) return 'contrast-outline'; // First Quarter
  if (phase < 0.467) return 'moon'; // Waxing Gibbous
  if (phase < 0.533) return 'moon'; // Full Moon
  if (phase < 0.717) return 'moon'; // Waning Gibbous
  if (phase < 0.783) return 'contrast-outline'; // Last Quarter
  return 'moon-outline'; // Waning Crescent
};

const getShortPhaseName = (phase_name: string): string => {
  const map: { [key: string]: string } = {
    'New Moon': 'New',
    'Waxing Crescent': 'Wax Cres',
    'First Quarter': '1st Qtr',
    'Waxing Gibbous': 'Wax Gib',
    'Full Moon': 'Full',
    'Waning Gibbous': 'Wan Gib',
    'Last Quarter': 'Last Qtr',
    'Waning Crescent': 'Wan Cres',
  };
  return map[phase_name] || phase_name;
};

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [monthData, setMonthData] = useState<DayData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<DayData | null>(null);

  useEffect(() => {
    fetchMonthData();
  }, [currentDate]);

  const fetchMonthData = async () => {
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

      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const days: DayData[] = [];

      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        
        // Calculate moon phase for this date
        // Simplified calculation - in production, you'd call the API for each day
        const daysSinceNew = ((date.getTime() / 86400000) - 10631) % 29.53059;
        const phase = daysSinceNew / 29.53059;
        
        let phase_name = 'New Moon';
        if (phase < 0.033 || phase > 0.967) phase_name = 'New Moon';
        else if (phase < 0.216) phase_name = 'Waxing Crescent';
        else if (phase < 0.283) phase_name = 'First Quarter';
        else if (phase < 0.467) phase_name = 'Waxing Gibbous';
        else if (phase < 0.533) phase_name = 'Full Moon';
        else if (phase < 0.717) phase_name = 'Waning Gibbous';
        else if (phase < 0.783) phase_name = 'Last Quarter';
        else phase_name = 'Waning Crescent';

        const illumination = Math.round((1 - Math.abs(phase - 0.5) * 2) * 100);

        days.push({
          date,
          phase,
          phase_name,
          illumination,
          isToday: date.getTime() === today.getTime(),
        });
      }

      setMonthData(days);
    } catch (err) {
      console.error('Error fetching month data:', err);
    } finally {
      setLoading(false);
    }
  };

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Get first day of month for proper calendar alignment
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#c0c0c0" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Month Navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={previousMonth} style={styles.navButton}>
            <Ionicons name="chevron-back" size={24} color="#c0c0c0" />
          </TouchableOpacity>
          
          <Text style={styles.monthTitle}>{monthName}</Text>
          
          <TouchableOpacity onPress={nextMonth} style={styles.navButton}>
            <Ionicons name="chevron-forward" size={24} color="#c0c0c0" />
          </TouchableOpacity>
        </View>

        {/* Week Day Headers */}
        <View style={styles.weekDaysContainer}>
          {weekDays.map((day) => (
            <View key={day} style={styles.weekDayCell}>
              <Text style={styles.weekDayText}>{day}</Text>
            </View>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={styles.calendarGrid}>
          {/* Empty cells for alignment */}
          {Array.from({ length: firstDayOfMonth }).map((_, index) => (
            <View key={`empty-${index}`} style={styles.dayCell} />
          ))}

          {/* Day cells */}
          {monthData.map((dayData, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.dayCell,
                dayData.isToday && styles.todayCell,
                selectedDay?.date === dayData.date && styles.selectedCell,
              ]}
              onPress={() => setSelectedDay(dayData)}
            >
              <Text style={[styles.dayNumber, dayData.isToday && styles.todayText]}>
                {dayData.date.getDate()}
              </Text>
              <Ionicons
                name={getMoonIcon(dayData.phase) as any}
                size={20}
                color={dayData.isToday ? '#ffffff' : '#c0c0c0'}
              />
            </TouchableOpacity>
          ))}
        </View>

        {/* Selected Day Info */}
        {selectedDay && (
          <View style={styles.selectedDayInfo}>
            <Text style={styles.selectedDateText}>
              {selectedDay.date.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
            <Text style={styles.selectedPhaseText}>{selectedDay.phase_name}</Text>
            <Text style={styles.selectedIllumText}>
              {selectedDay.illumination}% Illuminated
            </Text>
          </View>
        )}

        {/* Legend */}
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Moon Phases</Text>
          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <Ionicons name="moon-outline" size={20} color="#c0c0c0" />
              <Text style={styles.legendText}>New</Text>
            </View>
            <View style={styles.legendItem}>
              <Ionicons name="contrast-outline" size={20} color="#c0c0c0" />
              <Text style={styles.legendText}>Quarter</Text>
            </View>
            <View style={styles.legendItem}>
              <Ionicons name="moon" size={20} color="#c0c0c0" />
              <Text style={styles.legendText}>Full</Text>
            </View>
          </View>
        </View>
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
    padding: 16,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  navButton: {
    padding: 8,
  },
  monthTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#ffffff',
  },
  weekDaysContainer: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekDayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  weekDayText: {
    fontSize: 12,
    color: '#8a8a8a',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.1)',
  },
  todayCell: {
    backgroundColor: 'rgba(107, 91, 149, 0.3)',
    borderColor: '#6b5b95',
    borderWidth: 2,
  },
  selectedCell: {
    backgroundColor: 'rgba(192, 192, 192, 0.2)',
  },
  dayNumber: {
    fontSize: 14,
    color: '#c0c0c0',
    marginBottom: 4,
  },
  todayText: {
    fontWeight: 'bold',
    color: '#ffffff',
  },
  selectedDayInfo: {
    marginTop: 24,
    padding: 20,
    backgroundColor: 'rgba(107, 91, 149, 0.15)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    alignItems: 'center',
  },
  selectedDateText: {
    fontSize: 18,
    color: '#c0c0c0',
    marginBottom: 8,
  },
  selectedPhaseText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  selectedIllumText: {
    fontSize: 16,
    color: '#8a8a8a',
  },
  legend: {
    marginTop: 24,
    padding: 16,
    backgroundColor: 'rgba(107, 91, 149, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
  },
  legendTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#c0c0c0',
    marginBottom: 12,
  },
  legendGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  legendItem: {
    alignItems: 'center',
    gap: 4,
  },
  legendText: {
    fontSize: 12,
    color: '#8a8a8a',
  },
});