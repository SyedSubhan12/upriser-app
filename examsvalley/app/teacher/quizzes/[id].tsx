import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { api, curriculumApi, CurriculumBoard, Qualification, CurriculumSubject, Quiz, QuizQuestion } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface QuestionState {
  id?: string;
  question: string;
  options: string[];
  correctAnswer: number;
}

export default function EditQuizScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('15');
  const [isActive, setIsActive] = useState(true);
  
  // Selection state
  const [selectedBoard, setSelectedBoard] = useState<CurriculumBoard | null>(null);
  const [selectedQual, setSelectedQual] = useState<Qualification | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<CurriculumSubject | null>(null);
  
  const [questions, setQuestions] = useState<QuestionState[]>([]);

  // 1. Fetch Quiz Data
  const { data: quiz, isLoading: quizLoading } = useQuery<Quiz>({
    queryKey: ['quiz', id],
    queryFn: () => api.get<Quiz>(`/api/teacher/quizzes/${id}`),
    enabled: !!id,
  });

  // 2. Fetch Quiz Questions
  const { data: quizQuestions = [] } = useQuery<QuizQuestion[]>({
    queryKey: ['quiz-questions', id],
    queryFn: () => api.get<QuizQuestion[]>(`/api/teacher/quizzes/${id}/questions`),
    enabled: !!id,
  });

  // 3. Fetch Curriculum Data (Boards)
  const { data: boards = [] } = useQuery({
    queryKey: ['curriculum', 'boards'],
    queryFn: curriculumApi.getBoards,
  });

  // Effect to populate form when quiz data is loaded
  useEffect(() => {
    if (quiz) {
      setTitle(quiz.title);
      setDescription(quiz.description || '');
      setDuration(String(quiz.duration || 15));
      setIsActive(quiz.isActive ?? true);
      
      // Try to find the board in the loaded boards
      if (quiz.boardId) {
        const board = boards.find(b => b.id === quiz.boardId);
        if (board) setSelectedBoard(board);
      }
    }
  }, [quiz, boards]);

  // Effect to populate questions
  useEffect(() => {
    if (quizQuestions.length > 0) {
      setQuestions(quizQuestions.map(q => ({
        id: q.id,
        question: q.questionText,
        options: q.options,
        correctAnswer: q.correctOptionIndex
      })));
    } else if (!quizLoading && questions.length === 0) {
      // Add one empty question if none exist
      setQuestions([{ question: '', options: ['', '', '', ''], correctAnswer: 0 }]);
    }
  }, [quizQuestions, quizLoading]);

  const updateMutation = useMutation({
    mutationFn: (data: any) => api.patch(`/api/teacher/quizzes/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher-quizzes'] });
      qc.invalidateQueries({ queryKey: ['quiz', id] });
      Alert.alert('Updated', 'Quiz has been successfully updated.');
      router.back();
    },
    onError: (e: any) => Alert.alert('Update failed', e?.message || 'Try again'),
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

  function handleSave() {
    if (!title.trim()) return Alert.alert('Missing Field', 'Please enter a quiz title.');
    
    const invalidQuestion = questions.findIndex(q => {
      const filledOptions = q.options.filter(o => o.trim().length > 0);
      return !q.question.trim() || filledOptions.length < 2;
    });

    if (invalidQuestion !== -1) {
      return Alert.alert('Invalid Question', `Question ${invalidQuestion + 1} needs text and at least 2 options.`);
    }

    const cleanedQuestions = questions.map(q => ({
      id: q.id,
      question: q.question.trim(),
      options: q.options.map(o => o.trim()).filter(o => o.length > 0),
      correctAnswer: q.correctAnswer
    }));

    updateMutation.mutate({ 
      title: title.trim(), 
      description: description.trim(), 
      duration: parseInt(duration) || 0,
      isActive,
      questions: cleanedQuestions,
    });
  }

  if (quizLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Fetching quiz details...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Quiz</Text>
        <TouchableOpacity 
          style={styles.saveBtn}
          onPress={handleSave} 
          disabled={updateMutation.isPending}
        >
          {updateMutation.isPending ? (
            <ActivityIndicator size="small" color={Colors.onPrimary} />
          ) : (
            <Text style={styles.saveBtnText}>Update</Text>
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
            placeholder="Quiz Title"
            style={styles.input}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Description (optional)"
            multiline
            style={[styles.input, styles.textArea]}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Duration (min)</Text>
              <TextInput
                value={duration}
                onChangeText={setDuration}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
            <TouchableOpacity 
              style={[styles.statusToggle, { backgroundColor: isActive ? Colors.success + '15' : Colors.outlineVariant + '15' }]}
              onPress={() => setIsActive(!isActive)}
            >
              <Ionicons name={isActive ? "eye-outline" : "eye-off-outline"} size={20} color={isActive ? Colors.success : Colors.onSurfaceVariant} />
              <Text style={[styles.statusToggleText, { color: isActive ? Colors.success : Colors.onSurfaceVariant }]}>
                {isActive ? 'Active' : 'Draft'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Questions Section */}
        <View style={styles.formSection}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Questions ({questions.length})</Text>
            <TouchableOpacity onPress={addQuestion} style={styles.miniAddBtn}>
              <Ionicons name="add" size={16} color={Colors.primary} />
              <Text style={styles.miniAddBtnText}>Add</Text>
            </TouchableOpacity>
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
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  
  statusToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 50, borderRadius: 12, marginTop: 14 },
  statusToggleText: { fontSize: 14, fontFamily: 'SourceSans3_700Bold' },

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

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surfaceBackground },
  loadingText: { marginTop: 12, fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
});
