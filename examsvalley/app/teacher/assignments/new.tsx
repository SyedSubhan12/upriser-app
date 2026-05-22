import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { api, curriculumApi, CurriculumBoard, Qualification, CurriculumSubject } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function NewAssignmentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  
  // Selection state
  const [selectedBoard, setSelectedBoard] = useState<CurriculumBoard | null>(null);
  const [selectedQual, setSelectedQual] = useState<Qualification | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<CurriculumSubject | null>(null);

  // Fetch Curriculum Data
  const { data: boards = [] } = useQuery({
    queryKey: ['curriculum', 'boards'],
    queryFn: curriculumApi.getBoards,
  });

  const { data: quals = [] } = useQuery({
    queryKey: ['curriculum', 'quals', selectedBoard?.boardKey],
    queryFn: () => curriculumApi.getQualifications(selectedBoard!.boardKey),
    enabled: !!selectedBoard,
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ['curriculum', 'subjects', selectedQual?.id],
    queryFn: () => curriculumApi.getSubjects(selectedQual!.id),
    enabled: !!selectedQual,
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.post('/api/teacher/assignments', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher-assignments'] });
      Alert.alert('Success', 'Assignment created successfully!');
      router.back();
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Failed to create assignment'),
  });

  function handleCreate() {
    if (!title.trim()) return Alert.alert('Missing Field', 'Please enter an assignment title.');
    if (!selectedSubject) return Alert.alert('Missing Selection', 'Please select a Board, Qualification, and Subject.');
    if (!dueDate.trim()) return Alert.alert('Missing Field', 'Please enter a due date (YYYY-MM-DD).');

    createMutation.mutate({ 
      title: title.trim(), 
      description: description.trim(), 
      dueDate: dueDate.trim(), 
      totalMarks: parseInt(totalMarks) || 100,
      subjectId: selectedSubject.id,
      boardId: selectedBoard?.id,
      isActive: true,
    });
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Assignment</Text>
        <TouchableOpacity 
          style={styles.saveBtn}
          onPress={handleCreate} 
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? (
            <ActivityIndicator size="small" color={Colors.onTertiary} />
          ) : (
            <Text style={styles.saveBtnText}>Create</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Basic Information</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Assignment title (e.g. Past Paper Practice)"
            style={styles.input}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Detailed instructions for students..."
            multiline
            style={[styles.input, styles.textArea]}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Due Date (YYYY-MM-DD)</Text>
              <TextInput
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="2024-12-31"
                style={styles.input}
                placeholderTextColor={Colors.onSurfaceVariant}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Total Marks</Text>
              <TextInput
                value={totalMarks}
                onChangeText={setTotalMarks}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
          </View>
        </View>

        {/* Curriculum Selection */}
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Target Curriculum</Text>
          
          <Text style={styles.label}>Exam Board</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectorScroll}>
            {boards.map(b => (
              <TouchableOpacity 
                key={b.id} 
                onPress={() => { setSelectedBoard(b); setSelectedQual(null); setSelectedSubject(null); }}
                style={[styles.chip, selectedBoard?.id === b.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedBoard?.id === b.id && styles.chipTextActive]}>{b.displayName}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selectedBoard && (
            <>
              <Text style={styles.label}>Qualification</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectorScroll}>
                {quals.map(q => (
                  <TouchableOpacity 
                    key={q.id} 
                    onPress={() => { setSelectedQual(q); setSelectedSubject(null); }}
                    style={[styles.chip, selectedQual?.id === q.id && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selectedQual?.id === q.id && styles.chipTextActive]}>{q.displayName}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          {selectedQual && (
            <>
              <Text style={styles.label}>Subject</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectorScroll}>
                {subjects.map(s => (
                  <TouchableOpacity 
                    key={s.id} 
                    onPress={() => setSelectedSubject(s)}
                    style={[styles.chip, selectedSubject?.id === s.id && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selectedSubject?.id === s.id && styles.chipTextActive]}>{s.subjectName}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color={Colors.tertiary} />
          <Text style={styles.infoText}>
            Assignments will appear in the student's dashboard for the selected subject.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', 
    paddingHorizontal: 16, height: 60, backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle 
  },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  saveBtn: { 
    backgroundColor: Colors.tertiary, paddingHorizontal: 16, paddingVertical: 8, 
    borderRadius: 12, minWidth: 70, alignItems: 'center' 
  },
  saveBtnText: { color: Colors.onTertiary, fontFamily: 'Lexend_600SemiBold', fontSize: 14 },
  
  content: { padding: 16, paddingBottom: 100 },
  formSection: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface, marginBottom: 16 },
  
  input: { 
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle, 
    borderRadius: 12, padding: 14, marginBottom: 12, color: Colors.onSurface, 
    fontFamily: 'SourceSans3_400Regular', fontSize: 15 
  },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  label: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, marginBottom: 6, marginTop: 4 },
  row: { flexDirection: 'row', gap: 12 },
  
  selectorScroll: { marginBottom: 12 },
  chip: { 
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, 
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle, marginRight: 8 
  },
  chipActive: { backgroundColor: Colors.tertiary, borderColor: Colors.tertiary },
  chipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.onTertiary },

  infoBox: { 
    flexDirection: 'row', alignItems: 'center', gap: 12, 
    backgroundColor: Colors.tertiary + '10', padding: 16, borderRadius: 16, borderLeftWidth: 4, borderLeftColor: Colors.tertiary
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, lineHeight: 18 },
});
