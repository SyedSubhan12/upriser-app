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
import * as DocumentPicker from 'expo-document-picker';

export default function NewMaterialScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<any>(null);
  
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

  const uploadMutation = useMutation({
    mutationFn: async (data: any) => api.post('/api/teacher/materials', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher-materials'] });
      Alert.alert('Success', 'Material uploaded and sent for approval.');
      router.back();
    },
    onError: (e: any) => Alert.alert('Upload failed', e?.message || 'Try again'),
  });

  async function pickDocument() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
    });
    if (!res.canceled) {
      setFile(res.assets[0]);
    }
  }

  function handleUpload() {
    if (!title.trim()) return Alert.alert('Missing Field', 'Please enter a title.');
    if (!selectedSubject) return Alert.alert('Missing Selection', 'Please select a Board, Qualification, and Subject.');
    if (!file) return Alert.alert('Missing File', 'Please select a document to upload.');

    uploadMutation.mutate({ 
      title: title.trim(), 
      description: description.trim(), 
      subjectId: selectedSubject.id, 
      boardId: selectedBoard?.id, 
      fileName: file.name 
    });
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Upload Material</Text>
        <TouchableOpacity 
          style={styles.saveBtn}
          onPress={handleUpload} 
          disabled={uploadMutation.isPending}
        >
          {uploadMutation.isPending ? (
            <ActivityIndicator size="small" color={Colors.onSecondary} />
          ) : (
            <Text style={styles.saveBtnText}>Upload</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Basic Information</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Physics Chapter 1 Notes"
            style={styles.input}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="What is this material about? (optional)"
            multiline
            style={[styles.input, styles.textArea]}
            placeholderTextColor={Colors.onSurfaceVariant}
          />
          
          <Text style={styles.label}>Document (PDF or Image)</Text>
          <TouchableOpacity style={styles.picker} onPress={pickDocument}>
            <View style={[styles.pickerIcon, { backgroundColor: file ? Colors.success + '15' : Colors.secondary + '15' }]}>
              <Ionicons 
                name={file ? 'document-text' : 'cloud-upload-outline'} 
                size={24} 
                color={file ? Colors.success : Colors.secondary} 
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pickerTitle}>{file ? file.name : 'Select file to upload'}</Text>
              <Text style={styles.pickerSub}>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'PDF, JPEG, or PNG supported'}</Text>
            </View>
          </TouchableOpacity>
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
          <Ionicons name="shield-checkmark-outline" size={20} color={Colors.secondary} />
          <Text style={styles.infoText}>
            Your material will be reviewed by administrators before becoming public.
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
    backgroundColor: Colors.secondary, paddingHorizontal: 16, paddingVertical: 8, 
    borderRadius: 12, minWidth: 70, alignItems: 'center' 
  },
  saveBtnText: { color: Colors.onSecondary, fontFamily: 'Lexend_600SemiBold', fontSize: 14 },
  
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
  
  picker: { 
    flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, 
    backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, 
    borderColor: Colors.borderSubtle, borderStyle: 'dashed' 
  },
  pickerIcon: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pickerTitle: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface },
  pickerSub: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },

  selectorScroll: { marginBottom: 12 },
  chip: { 
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, 
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle, marginRight: 8 
  },
  chipActive: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
  chipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.onSecondary },

  infoBox: { 
    flexDirection: 'row', alignItems: 'center', gap: 12, 
    backgroundColor: Colors.secondary + '10', padding: 16, borderRadius: 16, borderLeftWidth: 4, borderLeftColor: Colors.secondary
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, lineHeight: 18 },
});
