import React, { useEffect, useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface JournalEntry {
  id: string;
  text: string;
  date: string;
  phase: string;
  phase_emoji: string;
  moon_sign?: string;
  illumination: number;
  timestamp: number;
}

interface MoonData {
  phase: number;
  phase_name: string;
  illumination: number;
  age: number;
  moonrise: string | null;
  moonset: string | null;
  timestamp: string;
}

const PHASE_PROMPTS: { [key: string]: string[] } = {
  'New Moon': [
    'What am I planting today?',
    'What intention do I set?',
    'What am I ready to begin?',
  ],
  'Waxing Crescent': [
    'What small step did I take?',
    'What feels like it\'s building?',
    'Where am I finding momentum?',
  ],
  'First Quarter': [
    'What challenge am I facing?',
    'What decision needs to be made?',
    'What am I committed to?',
  ],
  'Waxing Gibbous': [
    'What am I refining?',
    'What\'s almost ready?',
    'What do I need to adjust?',
  ],
  'Full Moon': [
    'What has come to fruition?',
    'What am I feeling intensely?',
    'What am I ready to release?',
  ],
  'Waning Gibbous': [
    'What wisdom did this cycle bring?',
    'What am I grateful for?',
    'What am I sharing with others?',
  ],
  'Last Quarter': [
    'What am I letting go of?',
    'What no longer serves me?',
    'What patterns am I breaking?',
  ],
  'Waning Crescent': [
    'What do I need to rest from?',
    'What am I surrendering?',
    'What silence is asking to be heard?',
  ],
};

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

export default function Journal() {
  const [moonData, setMoonData] = useState<MoonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [entryText, setEntryText] = useState('');
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [filterPhase, setFilterPhase] = useState<string>('All Phases');

  useEffect(() => {
    fetchMoonData();
    loadEntries();
  }, []);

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

  const loadEntries = async () => {
    try {
      const stored = await AsyncStorage.getItem('journal_entries');
      if (stored) {
        setEntries(JSON.parse(stored));
      }
    } catch (err) {
      console.error('Error loading entries:', err);
    }
  };

  const saveEntry = async () => {
    if (!entryText.trim() || !moonData) {
      Alert.alert('Empty Entry', 'Please write something before saving.');
      return;
    }

    const newEntry: JournalEntry = {
      id: Date.now().toString(),
      text: entryText.trim(),
      date: new Date().toLocaleString(),
      phase: moonData.phase_name,
      phase_emoji: PHASE_EMOJI_MAP[moonData.phase_name] || '🌙',
      illumination: moonData.illumination,
      timestamp: Date.now(),
    };

    const updatedEntries = [newEntry, ...entries];
    setEntries(updatedEntries);
    
    try {
      await AsyncStorage.setItem('journal_entries', JSON.stringify(updatedEntries));
      setEntryText('');
      Alert.alert('Entry Saved', 'Your thoughts are sealed under the moon. 🌙');
    } catch (err) {
      console.error('Error saving entry:', err);
      Alert.alert('Error', 'Failed to save entry');
    }
  };

  const exportEntries = async () => {
    if (entries.length === 0) {
      Alert.alert('No Entries', 'You have no journal entries to export yet.');
      return;
    }

    const exportData = JSON.stringify(entries, null, 2);
    
    try {
      await Share.share({
        message: exportData,
        title: 'Luna Tick Journal Export',
      });
    } catch (err) {
      console.error('Error sharing:', err);
    }
  };

  const clearAllEntries = () => {
    Alert.alert(
      'Clear All Entries',
      'Are you sure? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            setEntries([]);
            await AsyncStorage.removeItem('journal_entries');
            Alert.alert('Cleared', 'All entries have been removed.');
          },
        },
      ]
    );
  };

  const getPhasePatterns = () => {
    const phaseCounts: { [key: string]: number } = {};
    entries.forEach(entry => {
      phaseCounts[entry.phase] = (phaseCounts[entry.phase] || 0) + 1;
    });
    
    const sorted = Object.entries(phaseCounts).sort((a, b) => b[1] - a[1]);
    return sorted;
  };

  const filteredEntries = filterPhase === 'All Phases'
    ? entries
    : entries.filter(e => e.phase === filterPhase);

  const patterns = getPhasePatterns();
  const allPhases = Array.from(new Set(entries.map(e => e.phase)));

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading moon data...</Text>
      </View>
    );
  }

  if (!moonData) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Failed to load moon data</Text>
      </View>
    );
  }

  const currentPrompts = PHASE_PROMPTS[moonData.phase_name] || [
    'What are you feeling right now?',
  ];
  const phaseEmoji = PHASE_EMOJI_MAP[moonData.phase_name] || '🌙';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Current Moon Phase Card */}
        <View style={styles.currentPhaseCard}>
          <Text style={styles.currentPhaseEmoji}>{phaseEmoji}</Text>
          <Text style={styles.currentPhaseText}>{moonData.phase_name}</Text>
          <Text style={styles.illuminationText}>
            {moonData.illumination}% Illuminated • {moonData.age.toFixed(1)} days old
          </Text>
        </View>

        {/* Writing Prompts */}
        <View style={styles.promptsSection}>
          <Text style={styles.sectionTitle}>Writing Prompts</Text>
          {currentPrompts.map((prompt, index) => (
            <TouchableOpacity
              key={index}
              style={styles.promptButton}
              onPress={() => setEntryText(prompt + ' ')}
            >
              <Ionicons name="bulb-outline" size={16} color="#bc8cff" />
              <Text style={styles.promptText}>{prompt}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Entry Input */}
        <View style={styles.inputSection}>
          <TextInput
            style={styles.textInput}
            value={entryText}
            onChangeText={setEntryText}
            placeholder={`Under the ${moonData.phase_name}...`}
            placeholderTextColor="#6b5b95"
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />
          
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.saveButton]}
              onPress={saveEntry}
            >
              <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
              <Text style={styles.buttonText}>Seal Entry</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, styles.clearButton]}
              onPress={() => setEntryText('')}
            >
              <Ionicons name="close-circle" size={20} color="#8a8a8a" />
              <Text style={[styles.buttonText, { color: '#8a8a8a' }]}>Clear</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Pattern Recognition */}
        {entries.length >= 3 && patterns.length > 0 && (
          <View style={styles.patternCard}>
            <Text style={styles.patternTitle}>🔮 Your Pattern</Text>
            <Text style={styles.patternText}>
              You write most under the <Text style={styles.patternHighlight}>{patterns[0][0]}</Text>{' '}
              {PHASE_EMOJI_MAP[patterns[0][0]] || '🌙'} — {patterns[0][1]} of your {entries.length} entries.
            </Text>
            
            <View style={styles.phaseBarContainer}>
              {patterns.slice(0, 5).map(([phase, count]) => (
                <View key={phase} style={styles.phaseBar}>
                  <Text style={styles.phaseBarEmoji}>{PHASE_EMOJI_MAP[phase] || '🌙'}</Text>
                  <View style={styles.barBackground}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.min((count / entries.length) * 100, 100)}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.phaseBarCount}>{count}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Entries Header */}
        {entries.length > 0 && (
          <View style={styles.entriesHeader}>
            <Text style={styles.entriesCount}>
              {entries.length} {entries.length === 1 ? 'Entry' : 'Entries'}
            </Text>
            
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={exportEntries} style={styles.iconButton}>
                <Ionicons name="share-outline" size={20} color="#c0c0c0" />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={clearAllEntries} style={styles.iconButton}>
                <Ionicons name="trash-outline" size={20} color="#ff6b6b" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Filter */}
        {allPhases.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
          >
            <TouchableOpacity
              style={[
                styles.filterChip,
                filterPhase === 'All Phases' && styles.filterChipActive,
              ]}
              onPress={() => setFilterPhase('All Phases')}
            >
              <Text
                style={[
                  styles.filterChipText,
                  filterPhase === 'All Phases' && styles.filterChipTextActive,
                ]}
              >
                All
              </Text>
            </TouchableOpacity>
            
            {allPhases.map(phase => (
              <TouchableOpacity
                key={phase}
                style={[
                  styles.filterChip,
                  filterPhase === phase && styles.filterChipActive,
                ]}
                onPress={() => setFilterPhase(phase)}
              >
                <Text style={styles.filterEmoji}>{PHASE_EMOJI_MAP[phase]}</Text>
                <Text
                  style={[
                    styles.filterChipText,
                    filterPhase === phase && styles.filterChipTextActive,
                  ]}
                >
                  {phase}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Entries List */}
        {filteredEntries.length === 0 && entries.length > 0 ? (
          <Text style={styles.noEntriesText}>No entries for this phase</Text>
        ) : filteredEntries.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateEmoji}>📖</Text>
            <Text style={styles.emptyStateText}>Your lunar journal awaits...</Text>
            <Text style={styles.emptyStateSubtext}>Write your first entry above</Text>
          </View>
        ) : (
          filteredEntries.map(entry => (
            <View key={entry.id} style={styles.entryCard}>
              <View style={styles.entryHeader}>
                <Text style={styles.entryDate}>{entry.date}</Text>
                <View style={styles.entryBadges}>
                  <Text style={styles.entryPhaseBadge}>
                    {entry.phase_emoji} {entry.phase}
                  </Text>
                  <Text style={styles.entryIllumBadge}>
                    {entry.illumination}% lit
                  </Text>
                </View>
              </View>
              <Text style={styles.entryText}>"{entry.text}"</Text>
            </View>
          ))
        )}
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
    paddingBottom: 32,
  },
  loadingText: {
    color: '#8a8a8a',
    textAlign: 'center',
    marginTop: 40,
  },
  errorText: {
    color: '#ff6b6b',
    textAlign: 'center',
    marginTop: 40,
  },
  currentPhaseCard: {
    backgroundColor: 'rgba(107, 91, 149, 0.15)',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    alignItems: 'center',
    marginBottom: 24,
  },
  currentPhaseEmoji: {
    fontSize: 64,
    marginBottom: 8,
  },
  currentPhaseText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 8,
  },
  illuminationText: {
    fontSize: 14,
    color: '#8a8a8a',
  },
  promptsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#bc8cff',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  promptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(188, 140, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(188, 140, 255, 0.3)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 8,
  },
  promptText: {
    color: '#d2a8ff',
    fontSize: 14,
    fontStyle: 'italic',
    flex: 1,
  },
  inputSection: {
    marginBottom: 24,
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    borderRadius: 16,
    padding: 16,
    color: '#ffffff',
    fontSize: 16,
    minHeight: 120,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  saveButton: {
    backgroundColor: '#6b5b95',
  },
  clearButton: {
    backgroundColor: 'rgba(138, 138, 138, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(138, 138, 138, 0.3)',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  patternCard: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(88, 166, 255, 0.3)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  patternTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#58a6ff',
    marginBottom: 8,
  },
  patternText: {
    color: '#c9d1d9',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  patternHighlight: {
    color: '#58a6ff',
    fontWeight: '700',
  },
  phaseBarContainer: {
    gap: 8,
  },
  phaseBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phaseBarEmoji: {
    fontSize: 16,
    width: 24,
  },
  barBackground: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#6b5b95',
    borderRadius: 3,
  },
  phaseBarCount: {
    fontSize: 12,
    color: '#8a8a8a',
    width: 24,
    textAlign: 'right',
  },
  entriesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  entriesCount: {
    fontSize: 14,
    color: '#8a8a8a',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    padding: 8,
  },
  filterScroll: {
    marginBottom: 16,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    gap: 4,
  },
  filterChipActive: {
    backgroundColor: 'rgba(107, 91, 149, 0.3)',
    borderColor: '#6b5b95',
  },
  filterEmoji: {
    fontSize: 14,
  },
  filterChipText: {
    color: '#8a8a8a',
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#c0c0c0',
  },
  noEntriesText: {
    color: '#8a8a8a',
    textAlign: 'center',
    marginTop: 24,
    fontStyle: 'italic',
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 40,
  },
  emptyStateEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyStateText: {
    fontSize: 18,
    color: '#c0c0c0',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#6b5b95',
    fontStyle: 'italic',
  },
  entryCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  entryHeader: {
    marginBottom: 12,
  },
  entryDate: {
    fontSize: 12,
    color: '#58a6ff',
    marginBottom: 8,
    fontWeight: '600',
  },
  entryBadges: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  entryPhaseBadge: {
    backgroundColor: 'rgba(107, 91, 149, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(107, 91, 149, 0.5)',
    color: '#bc8cff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 11,
    fontWeight: '600',
  },
  entryIllumBadge: {
    backgroundColor: 'rgba(88, 166, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(88, 166, 255, 0.3)',
    color: '#58a6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 11,
    fontWeight: '600',
  },
  entryText: {
    color: '#c9d1d9',
    fontSize: 15,
    lineHeight: 24,
    fontStyle: 'italic',
  },
});