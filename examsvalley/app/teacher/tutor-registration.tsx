import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

const DEGREES = [
  { label: "Bachelor's Degree", value: 'bachelors' },
  { label: "Master's Degree", value: 'masters' },
  { label: 'Doctorate (PhD)', value: 'doctorate' },
  { label: 'Other Certification', value: 'other' },
];

const COMMON_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English', 'Economics', 'Business Studies'];

export default function TutorRegistrationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [name, setName] = useState(user?.name || '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [degree, setDegree] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);
  const [bio, setBio] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [university, setUniversity] = useState('');

  // Fetch existing registration if any
  const { data: existing, isLoading: isFetching } = useQuery({
    queryKey: ['tutor-registration', user?.id],
    queryFn: () => api.get<any>('/api/teacher/tutor-registration'),
    enabled: !!user,
  });

  useEffect(() => {
    if (existing) {
      setName(existing.name || user?.name || '');
      setPhoneNumber(existing.phoneNumber || '');
      setDegree(existing.degree || '');
      setExperienceYears(existing.experienceYears || 0);
      setBio(existing.bio || '');
      setSelectedSubjects(existing.subjects || []);
      // university isn't in schema but we can store it in bio or a JSON field later
    }
  }, [existing, user]);

  const mutation = useMutation({
    mutationFn: (data: any) => api.post('/api/teacher/tutor-registration', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tutor-registration'] });
      Alert.alert('Success', 'Your tutor registration has been submitted and is pending review.');
      router.back();
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Failed to submit registration'),
  });

  function toggleSubject(subject: string) {
    if (selectedSubjects.includes(subject)) {
      setSelectedSubjects(selectedSubjects.filter(s => s !== subject));
    } else {
      setSelectedSubjects([...selectedSubjects, subject]);
    }
  }

  function handleSave() {
    if (!name.trim() || !phoneNumber.trim() || !degree) {
      return Alert.alert('Validation', 'Please fill in your name, phone number, and degree.');
    }
    mutation.mutate({
      name: name.trim(),
      email: user?.email,
      phoneNumber: phoneNumber.trim(),
      degree,
      experienceYears,
      bio: bio.trim(),
      subjects: selectedSubjects,
    });
  }

  if (isFetching) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  const status = existing?.status || 'none';

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { paddingTop: insets.top }]}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tutor Registration</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.introSection}>
          <Text style={styles.title}>Become a Tutor</Text>
          <Text style={styles.subtitle}>Join our community of expert educators and start shaping futures today.</Text>
          
          {status !== 'none' && (
            <View style={[styles.statusBanner, status === 'approved' ? styles.statusApproved : styles.statusPending]}>
              <Ionicons 
                name={status === 'approved' ? 'checkmark-circle' : 'time'} 
                size={20} 
                color={status === 'approved' ? Colors.accentSuccess : Colors.accentWarning} 
              />
              <Text style={[styles.statusText, { color: status === 'approved' ? Colors.accentSuccess : Colors.accentWarning }]}>
                Status: {status.toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-outline" size={20} color={Colors.primary} />
            <Text style={styles.cardTitle}>Personal Information</Text>
          </View>
          
          <Text style={styles.label}>FULL NAME</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your full name"
            style={styles.input}
            placeholderTextColor={Colors.onSurfaceVariant}
          />

          <Text style={styles.label}>PHONE NUMBER</Text>
          <TextInput
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            placeholder="+1 234 567 890"
            keyboardType="phone-pad"
            style={styles.input}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="school-outline" size={20} color={Colors.primary} />
            <Text style={styles.cardTitle}>Professional Background</Text>
          </View>

          <Text style={styles.label}>HIGHEST DEGREE</Text>
          <View style={styles.degreeGrid}>
            {DEGREES.map((d) => (
              <TouchableOpacity 
                key={d.value}
                style={[styles.degreeBtn, degree === d.value && styles.degreeBtnSelected]}
                onPress={() => setDegree(d.value)}
              >
                <Text style={[styles.degreeBtnText, degree === d.value && styles.degreeBtnTextSelected]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>YEARS OF EXPERIENCE</Text>
          <View style={styles.counterRow}>
            <TouchableOpacity 
              style={styles.counterBtn} 
              onPress={() => setExperienceYears(Math.max(0, experienceYears - 1))}
            >
              <Ionicons name="remove" size={20} color={Colors.onSurface} />
            </TouchableOpacity>
            <Text style={styles.counterValue}>{experienceYears}</Text>
            <TouchableOpacity 
              style={styles.counterBtn} 
              onPress={() => setExperienceYears(experienceYears + 1)}
            >
              <Ionicons name="add" size={20} color={Colors.onSurface} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="book-outline" size={20} color={Colors.primary} />
            <Text style={styles.cardTitle}>Subjects of Expertise</Text>
          </View>
          <View style={styles.subjectsGrid}>
            {COMMON_SUBJECTS.map((s) => (
              <TouchableOpacity 
                key={s}
                style={[styles.subjectChip, selectedSubjects.includes(s) && styles.subjectChipSelected]}
                onPress={() => toggleSubject(s)}
              >
                <Text style={[styles.subjectText, selectedSubjects.includes(s) && styles.subjectTextSelected]}>
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="create-outline" size={20} color={Colors.primary} />
            <Text style={styles.cardTitle}>Short Bio</Text>
          </View>
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder="Tell us about your teaching style and background..."
            multiline
            numberOfLines={4}
            style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
        </View>

        <TouchableOpacity 
          style={[styles.submitBtn, mutation.isPending && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            <ActivityIndicator color={Colors.onPrimary} />
          ) : (
            <Text style={styles.submitBtnText}>
              {status === 'none' ? 'Submit Registration' : 'Update Registration'}
            </Text>
          )}
        </TouchableOpacity>
        
        <Text style={styles.footerNote}>You can update your application at any time.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 16, 
    height: 56, 
    borderBottomWidth: 1, 
    borderBottomColor: Colors.borderSubtle,
    backgroundColor: Colors.surface,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  content: { padding: 20, paddingBottom: 100 },
  introSection: { marginBottom: 24 },
  title: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 8 },
  subtitle: { fontSize: 16, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, lineHeight: 22 },
  statusBanner: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8, 
    padding: 12, 
    borderRadius: 12, 
    marginTop: 16,
    borderWidth: 1,
  },
  statusPending: { backgroundColor: Colors.accentWarning + '10', borderColor: Colors.accentWarning + '30' },
  statusApproved: { backgroundColor: Colors.accentSuccess + '10', borderColor: Colors.accentSuccess + '30' },
  statusText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold' },
  card: { 
    backgroundColor: Colors.surfaceCard, 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 20, 
    borderWidth: 1, 
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8, 
    marginBottom: 16, 
    paddingBottom: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: Colors.borderSubtle 
  },
  cardTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  label: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, letterSpacing: 1, marginBottom: 8, marginTop: 4 },
  input: { 
    borderWidth: 1, 
    borderColor: Colors.borderSubtle, 
    borderRadius: 10, 
    padding: 12, 
    fontSize: 15, 
    color: Colors.onSurface, 
    fontFamily: 'SourceSans3_400Regular',
    marginBottom: 16,
    backgroundColor: Colors.surfaceContainerLow,
  },
  degreeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  degreeBtn: { 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 10, 
    borderWidth: 1, 
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.surface,
  },
  degreeBtnSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  degreeBtnText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  degreeBtnTextSelected: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold' },
  counterRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 20, 
    borderWidth: 1, 
    borderColor: Colors.borderSubtle, 
    borderRadius: 10, 
    alignSelf: 'flex-start',
    backgroundColor: Colors.surface,
    padding: 4,
    marginBottom: 10,
  },
  counterBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: Colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center' },
  counterValue: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, width: 30, textAlign: 'center' },
  subjectsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  subjectChip: { 
    paddingHorizontal: 14, 
    paddingVertical: 8, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.surface,
  },
  subjectChipSelected: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  subjectText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  subjectTextSelected: { color: Colors.onPrimaryContainer, fontFamily: 'SourceSans3_600SemiBold' },
  submitBtn: { 
    backgroundColor: Colors.primary, 
    padding: 16, 
    borderRadius: 12, 
    alignItems: 'center', 
    marginTop: 10,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 16 },
  footerNote: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center', marginTop: 16, marginBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
});
