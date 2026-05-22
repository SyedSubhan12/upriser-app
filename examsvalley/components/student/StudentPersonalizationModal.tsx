import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import {
  CurriculumBoard,
  CurriculumSubject,
  Qualification,
  curriculumApi,
  studentRegistrationApi,
} from '@/lib/api';

type Props = {
  visible: boolean;
  userName: string;
};

type Step = 'board' | 'qualification' | 'subject';

export function isStudentPersonalizationComplete(registration?: {
  board?: string | null;
  qualifications?: string | null;
  subject?: string | null;
} | null): boolean {
  return !!(
    registration?.board?.trim() &&
    registration?.qualifications?.trim() &&
    registration?.subject?.trim()
  );
}

export default function StudentPersonalizationModal({ visible, userName }: Props) {
  const queryClient = useQueryClient();
  const [selectedBoard, setSelectedBoard] = useState<CurriculumBoard | null>(null);
  const [selectedQual, setSelectedQual] = useState<Qualification | null>(null);
  const [selectedSubjects, setSelectedSubjects] = useState<CurriculumSubject[]>([]);
  const [error, setError] = useState('');

  const { data: boards = [], isLoading: boardsLoading } = useQuery({
    queryKey: ['curriculum-boards'],
    queryFn: curriculumApi.getBoards,
    enabled: visible,
    staleTime: 10 * 60 * 1000,
  });

  const { data: qualifications = [], isLoading: qualsLoading } = useQuery({
    queryKey: ['curriculum-quals', selectedBoard?.boardKey],
    queryFn: () => curriculumApi.getQualifications(selectedBoard!.boardKey),
    enabled: visible && !!selectedBoard,
    staleTime: 10 * 60 * 1000,
  });

  const { data: subjects = [], isLoading: subjectsLoading } = useQuery({
    queryKey: ['curriculum-subjects', selectedQual?.id],
    queryFn: () => curriculumApi.getSubjects(selectedQual!.id),
    enabled: visible && !!selectedQual,
    staleTime: 10 * 60 * 1000,
  });

  const step: Step = useMemo(() => {
    if (!selectedBoard) return 'board';
    if (!selectedQual) return 'qualification';
    return 'subject';
  }, [selectedBoard, selectedQual]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!selectedBoard || !selectedQual || selectedSubjects.length === 0) {
        throw new Error('Choose your board, qualification, and at least one subject.');
      }
      return studentRegistrationApi.saveOnboarding({
        name: userName || 'Student',
        board: selectedBoard.displayName || selectedBoard.boardKey,
        qualifications: selectedQual.displayName || selectedQual.qualKey,
        subject: selectedSubjects.map(subject => subject.subjectName).join(', '),
      });
    },
    onSuccess: (registration) => {
      setError('');
      queryClient.setQueryData(['student-registration'], registration);
      queryClient.setQueriesData({ queryKey: ['student-registration-check'] }, {
        hasRegistration: true,
        registration,
      });
      queryClient.invalidateQueries({ queryKey: ['student-registration'] });
      queryClient.invalidateQueries({ queryKey: ['student-registration-check'] });
    },
    onError: (err: Error) => setError(err.message || 'Could not save your study setup.'),
  });

  function chooseBoard(board: CurriculumBoard) {
    setSelectedBoard(board);
    setSelectedQual(null);
    setSelectedSubjects([]);
    setError('');
  }

  function chooseQualification(qual: Qualification) {
    setSelectedQual(qual);
    setSelectedSubjects([]);
    setError('');
  }

  function toggleSubject(subject: CurriculumSubject) {
    setSelectedSubjects(current => {
      const exists = current.some(item => item.id === subject.id);
      if (exists) {
        return current.filter(item => item.id !== subject.id);
      }
      return [...current, subject];
    });
    setError('');
  }

  function renderProgress() {
    const items = [
      { key: 'board', label: 'Board', done: !!selectedBoard },
      { key: 'qualification', label: 'Qualification', done: !!selectedQual },
      { key: 'subject', label: 'Subjects', done: selectedSubjects.length > 0 },
    ];

    return (
      <View style={styles.progressRow}>
        {items.map(item => {
          const active = step === item.key || item.done;
          return (
            <View key={item.key} style={styles.progressItem}>
              <View style={[styles.progressDot, active && styles.progressDotActive]}>
                {item.done ? (
                  <Ionicons name="checkmark" size={12} color={Colors.onPrimary} />
                ) : (
                  <Text style={[styles.progressDotText, active && styles.progressDotTextActive]}>
                    {items.findIndex(i => i.key === item.key) + 1}
                  </Text>
                )}
              </View>
              <Text style={[styles.progressLabel, active && styles.progressLabelActive]}>{item.label}</Text>
            </View>
          );
        })}
      </View>
    );
  }

  function renderBoardStep() {
    if (boardsLoading) return <ActivityIndicator color={Colors.primary} style={styles.loader} />;

    return (
      <View style={styles.optionGrid}>
        {boards.filter(board => board.isEnabled).map(board => (
          <TouchableOpacity
            key={board.id}
            style={styles.optionCard}
            onPress={() => chooseBoard(board)}
            activeOpacity={0.82}
          >
            <View style={styles.optionIcon}>
              <Ionicons name="school-outline" size={22} color={Colors.primary} />
            </View>
            <Text style={styles.optionTitle}>{board.displayName}</Text>
            <Text style={styles.optionSub} numberOfLines={2}>{board.fullName}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  function renderQualificationStep() {
    if (qualsLoading) return <ActivityIndicator color={Colors.primary} style={styles.loader} />;

    return (
      <View style={styles.optionList}>
        {qualifications.map(qual => (
          <TouchableOpacity
            key={qual.id}
            style={styles.listItem}
            onPress={() => chooseQualification(qual)}
            activeOpacity={0.82}
          >
            <Ionicons name="ribbon-outline" size={22} color={Colors.secondary} />
            <View style={styles.listTextWrap}>
              <Text style={styles.listTitle}>{qual.displayName}</Text>
              <Text style={styles.listSub}>{qual.qualKey.toUpperCase()}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.outline} />
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  function renderSubjectStep() {
    if (subjectsLoading) return <ActivityIndicator color={Colors.primary} style={styles.loader} />;

    return (
      <View style={styles.optionGrid}>
        {subjects.map(subject => {
          const active = selectedSubjects.some(item => item.id === subject.id);
          return (
            <TouchableOpacity
              key={subject.id}
              style={[styles.optionCard, active && styles.optionCardActive]}
              onPress={() => toggleSubject(subject)}
              activeOpacity={0.82}
            >
              <View style={[styles.optionIcon, active && styles.optionIconActive]}>
                <Ionicons name="book-outline" size={21} color={active ? Colors.onPrimary : Colors.tertiary} />
              </View>
              <Text style={[styles.optionTitle, active && styles.optionTitleActive]} numberOfLines={2}>
                {subject.subjectName}
              </Text>
              {!!subject.subjectCode && (
                <Text style={[styles.optionSub, active && styles.optionSubActive]}>{subject.subjectCode}</Text>
              )}
              {active && (
                <View style={styles.selectedBadge}>
                  <Text style={styles.selectedBadgeText}>
                    {selectedSubjects.findIndex(item => item.id === subject.id) + 1}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Ionicons name="compass-outline" size={24} color={Colors.onPrimary} />
            </View>
            <Text style={styles.title}>Set up your study portal</Text>
            <Text style={styles.subtitle}>
              Pick your exam path so ExamsValley can open the right resources and practice papers first.
            </Text>
          </View>

          {renderProgress()}

          <View style={styles.selectionSummary}>
            <TouchableOpacity
              style={[styles.summaryPill, selectedBoard && styles.summaryPillActive]}
              onPress={() => {
                setSelectedBoard(null);
                setSelectedQual(null);
                setSelectedSubjects([]);
              }}
              disabled={!selectedBoard || saveMutation.isPending}
            >
              <Text style={[styles.summaryText, selectedBoard && styles.summaryTextActive]} numberOfLines={1}>
                {selectedBoard?.displayName || 'Board'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.summaryPill, selectedQual && styles.summaryPillActive]}
              onPress={() => {
                setSelectedQual(null);
                setSelectedSubjects([]);
              }}
              disabled={!selectedQual || saveMutation.isPending}
            >
              <Text style={[styles.summaryText, selectedQual && styles.summaryTextActive]} numberOfLines={1}>
                {selectedQual?.displayName || 'Qualification'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
            {step === 'board' && renderBoardStep()}
            {step === 'qualification' && renderQualificationStep()}
            {step === 'subject' && renderSubjectStep()}
          </ScrollView>

          {step === 'subject' && (
            <View style={styles.subjectSummary}>
              <Text style={styles.subjectSummaryLabel}>
                {selectedSubjects.length > 0 ? `Selected ${selectedSubjects.length}` : 'Select one or more subjects'}
              </Text>
              {selectedSubjects.length > 0 && (
                <Text style={styles.subjectSummaryText} numberOfLines={2}>
                  {selectedSubjects.map(subject => subject.subjectName).join(', ')}
                </Text>
              )}
            </View>
          )}

          {!!error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={18} color={Colors.accentError} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveButton, (selectedSubjects.length === 0 || saveMutation.isPending) && styles.saveButtonDisabled]}
            disabled={selectedSubjects.length === 0 || saveMutation.isPending}
            onPress={() => saveMutation.mutate()}
            activeOpacity={0.86}
          >
            {saveMutation.isPending ? (
              <ActivityIndicator color={Colors.onPrimary} />
            ) : (
              <>
                <Text style={styles.saveButtonText}>Save and Continue</Text>
                <Ionicons name="arrow-forward" size={18} color={Colors.onPrimary} />
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.64)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusXl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  header: { alignItems: 'center', paddingHorizontal: 4, paddingTop: 6 },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 12,
  },
  progressItem: { flex: 1, alignItems: 'center', gap: 5 },
  progressDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceCard,
  },
  progressDotActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  progressDotText: { fontSize: 11, fontFamily: 'Lexend_700Bold', color: Colors.textSecondary },
  progressDotTextActive: { color: Colors.onPrimary },
  progressLabel: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  progressLabelActive: { color: Colors.primary },
  selectionSummary: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  summaryPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: Colors.radiusFull,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: Colors.surfaceCard,
  },
  summaryPillActive: { backgroundColor: Colors.primaryFixed, borderColor: Colors.primaryFixedDim },
  summaryText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  summaryTextActive: { color: Colors.onPrimaryFixed },
  body: { maxHeight: 390 },
  bodyContent: { paddingVertical: 4 },
  loader: { marginVertical: 36 },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  optionCard: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 118,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 13,
    justifyContent: 'center',
  },
  optionCardActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  optionIconActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  optionTitle: { fontSize: 14, lineHeight: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  optionTitleActive: { color: Colors.onPrimary },
  optionSub: { marginTop: 3, fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  optionSubActive: { color: 'rgba(255,255,255,0.76)' },
  selectedBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: Colors.radiusFull,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedBadgeText: { fontSize: 11, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary },
  optionList: { gap: 9 },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  listTextWrap: { flex: 1 },
  listTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  listSub: { marginTop: 2, fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  subjectSummary: {
    marginTop: 10,
    padding: 12,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  subjectSummaryLabel: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  subjectSummaryText: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textPrimary,
  },
  errorBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.accentError + '12',
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.accentError },
  saveButton: {
    marginTop: 14,
    minHeight: 50,
    borderRadius: Colors.radiusFull,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonDisabled: { opacity: 0.48 },
  saveButtonText: { fontSize: 15, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary },
});
