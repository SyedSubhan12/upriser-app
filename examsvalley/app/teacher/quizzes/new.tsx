import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Alert, ActivityIndicator, Modal
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { api, curriculumApi, CurriculumBoard, Qualification, CurriculumSubject } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';

interface Question {
  question: string;
  options: string[];
  correctAnswer: number;
}

export default function NewQuizScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('15');
  
  // Selection state
  const [selectedBoard, setSelectedBoard] = useState<CurriculumBoard | null>(null);
  const [selectedQual, setSelectedQual] = useState<Qualification | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<CurriculumSubject | null>(null);
  
  const [questions, setQuestions] = useState<Question[]>([
    { question: '', options: ['', '', '', ''], correctAnswer: 0 }
  ]);
  const [aiLoading, setAiLoading] = useState(false);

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
    mutationFn: (data: any) => api.post('/api/teacher/quizzes', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher-quizzes'] });
      Alert.alert('Success', 'Quiz created successfully!');
      router.back();
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Failed to create quiz'),
  });

  function addQuestion() {
    setQuestions([...questions, { question: '', options: ['', '', '', ''], correctAnswer: 0 }]);
  }

  function updateQuestion(index: number, field: string, value: any) {
    const next = [...questions];
    (next[index] as any)[field] = value;
    setQuestions(next);
  }

  function updateOption(qIndex: number, oIndex: number, value: string) {
    const next = [...questions];
    next[qIndex].options[oIndex] = value;
    setQuestions(next);
  }

  function handleCreate() {
    if (!title.trim()) return Alert.alert('Missing Field', 'Please enter a quiz title.');
    if (!selectedSubject) return Alert.alert('Missing Selection', 'Please select a Board, Qualification, and Subject.');
    
    const invalidQuestion = questions.findIndex(q => {
      const filledOptions = q.options.filter(o => o.trim().length > 0);
      return !q.question.trim() || filledOptions.length < 2;
    });

    if (invalidQuestion !== -1) {
      return Alert.alert('Invalid Question', `Question ${invalidQuestion + 1} needs text and at least 2 options.`);
    }

    const cleanedQuestions = questions.map(q => ({
      question: q.question.trim(),
      options: q.options.map(o => o.trim()).filter(o => o.length > 0),
      correctAnswer: q.correctAnswer
    }));

    createMutation.mutate({ 
      title: title.trim(), 
      description: description.trim(), 
      subjectId: selectedSubject.id, 
      boardId: selectedBoard?.id,
      duration: parseInt(duration) || 0,
      questions: cleanedQuestions,
      isActive: true,
      isPublished: true,
    });
  }

  async function pickImageAndExtract() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission Denied', 'We need access to your photos to extract MCQs.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const image = result.assets[0];
    setAiLoading(true);

    try {
      const formData = new FormData();
      formData.append('image', {
        uri: image.uri,
        name: 'extract.jpg',
        type: 'image/jpeg',
      } as any);

      const mcqResponse: any = await api.upload('/api/teacher/extract-mcq-from-image', formData);

      // Normalize response to an array of questions
      const extractedQuestions: any[] = Array.isArray(mcqResponse)
        ? mcqResponse
        : (mcqResponse?.questions ? mcqResponse.questions : [mcqResponse]);

      if (extractedQuestions.length === 0) {
        throw new Error('No questions could be extracted from this image.');
      }

      // Map each extracted question to our internal Question format
      const newQuestions: Question[] = extractedQuestions.map((mcq: any) => ({
        question: mcq.questionText || mcq.question || '',
        options: Array.isArray(mcq.options) ? mcq.options.map((o: any) => o.text) : [],
        correctAnswer: mcq.correctOptionIndex ?? -1,
      }));

      // If the first question is empty, replace it. Otherwise append.
      if (questions.length === 1 && !questions[0].question.trim() && questions[0].options.every(o => !o.trim())) {
        setQuestions([...newQuestions]);
      } else {
        setQuestions([...questions, ...newQuestions]);
      }

      Alert.alert('Success', `Successfully extracted ${newQuestions.length} MCQ(s)!`);
    } catch (e: any) {
      Alert.alert('Extraction Failed', e?.message || 'AI could not extract MCQ from this image.');
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Quiz</Text>
        <TouchableOpacity 
          style={styles.saveBtn}
          onPress={handleCreate} 
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? (
            <ActivityIndicator size="small" color={Colors.onPrimary} />
          ) : (
            <Text style={styles.saveBtnText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Basic Info Section */}
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Basic Information</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Enter quiz title (e.g. Algebra Basics)"
            style={styles.input}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Description or instructions (optional)"
            multiline
            style={[styles.input, styles.textArea]}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Duration (minutes)</Text>
              <TextInput
                value={duration}
                onChangeText={setDuration}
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

        {/* Questions Section */}
        <View style={styles.formSection}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Questions ({questions.length})</Text>
            <View style={styles.row}>
              <TouchableOpacity 
                onPress={pickImageAndExtract} 
                style={[styles.miniAddBtn, { backgroundColor: Colors.tertiary + '15' }]}
                disabled={aiLoading}
              >
                {aiLoading ? (
                  <ActivityIndicator size="small" color={Colors.tertiary} />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={16} color={Colors.tertiary} />
                    <Text style={[styles.miniAddBtnText, { color: Colors.tertiary }]}>AI Extract</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={addQuestion} style={styles.miniAddBtn}>
                <Ionicons name="add" size={16} color={Colors.primary} />
                <Text style={styles.miniAddBtnText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
          
          {questions.map((q, qIndex) => (
            <View key={qIndex} style={styles.questionCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.questionNum}>Question {qIndex + 1}</Text>
                {questions.length > 1 && (
                  <TouchableOpacity onPress={() => setQuestions(questions.filter((_, i) => i !== qIndex))}>
                    <Ionicons name="trash-outline" size={18} color={Colors.error} />
                  </TouchableOpacity>
                )}
              </View>
              <TextInput
                value={q.question}
                onChangeText={(v) => updateQuestion(qIndex, 'question', v)}
                placeholder="Question text..."
                style={styles.input}
                multiline
                placeholderTextColor={Colors.onSurfaceVariant}
              />
              <Text style={[styles.label, { marginBottom: 8 }]}>Options (Mark correct answer)</Text>
              {q.options.map((opt, oIndex) => (
                <View key={oIndex} style={styles.optionRow}>
                  <TouchableOpacity 
                    onPress={() => updateQuestion(qIndex, 'correctAnswer', oIndex)}
                    style={[styles.radio, q.correctAnswer === oIndex && styles.radioSelected]}
                  >
                    {q.correctAnswer === oIndex && <View style={styles.radioInner} />}
                  </TouchableOpacity>
                  <TextInput
                    value={opt}
                    onChangeText={(v) => updateOption(qIndex, oIndex, v)}
                    placeholder={`Option ${oIndex + 1}`}
                    style={styles.optionInput}
                    placeholderTextColor={Colors.onSurfaceVariant}
                  />
                </View>
              ))}
            </View>
          ))}
          
          <TouchableOpacity style={styles.fullAddBtn} onPress={addQuestion}>
            <Ionicons name="add" size={20} color={Colors.primary} />
            <Text style={styles.fullAddBtnText}>Add Another Question</Text>
          </TouchableOpacity>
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
    backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 8, 
    borderRadius: 12, minWidth: 70, alignItems: 'center' 
  },
  saveBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 14 },
  
  content: { padding: 16, paddingBottom: 100 },
  formSection: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface, marginBottom: 16 },
  
  input: { 
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle, 
    borderRadius: 12, padding: 14, marginBottom: 12, color: Colors.onSurface, 
    fontFamily: 'SourceSans3_400Regular', fontSize: 15 
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  label: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, marginBottom: 6, marginTop: 4 },
  row: { flexDirection: 'row', gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  
  selectorScroll: { marginBottom: 12 },
  chip: { 
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, 
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle, marginRight: 8 
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.onPrimary },

  questionCard: { 
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 16, 
    borderWidth: 1, borderColor: Colors.borderSubtle 
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  questionNum: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.primary },
  
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  radio: { 
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, 
    borderColor: Colors.outline, alignItems: 'center', justifyContent: 'center' 
  },
  radioSelected: { borderColor: Colors.primary },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.primary },
  optionInput: { 
    flex: 1, backgroundColor: Colors.surfaceContainerLow, borderRadius: 8, 
    paddingHorizontal: 12, paddingVertical: 10, color: Colors.onSurface, 
    fontFamily: 'SourceSans3_400Regular', fontSize: 14 
  },
  
  miniAddBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primary + '10', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  miniAddBtnText: { fontSize: 13, fontFamily: 'SourceSans3_700Bold', color: Colors.primary },
  
  fullAddBtn: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, 
    padding: 16, borderRadius: 12, borderColor: Colors.primary, borderStyle: 'dashed', borderWidth: 1.5 
  },
  fullAddBtnText: { fontSize: 15, fontFamily: 'SourceSans3_700Bold', color: Colors.primary },
});
