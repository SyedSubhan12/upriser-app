import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, ScrollView, Image, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface TutorRegistration {
  id: string;
  userId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  linkedinUrl?: string;
  subjects?: string[];
  qualifications?: string;
  experienceYears?: number;
  availableHours?: string;
  bio?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: string;
  avatar?: string | null;
}

interface RegistrationsResponse {
  data: TutorRegistration[];
  total: number;
}

const STATUS_FILTERS: Array<{ key: 'pending' | 'approved' | 'rejected' | 'all'; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

export default function TutorsPendingScreen() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [selectedTutor, setSelectedTutor] = useState<TutorRegistration | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  const { data, isLoading, error, refetch } = useQuery<RegistrationsResponse>({
    queryKey: ['admin', 'tutor-registrations'],
    queryFn: () => api.get<RegistrationsResponse>('/api/admin/tutors/registrations'),
  });

  const filteredRegistrations = data?.data?.filter((r) => {
    if (statusFilter === 'all') return true;
    return r.status === statusFilter;
  }) || [];

  function trackId(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/tutors/registrations/${id}/approve`, {}),
    onMutate: (id) => trackId(id, true),
    onSettled: (_d, _e, id) => trackId(id, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      setSelectedTutor(null);
      Alert.alert('Success', 'Tutor application approved successfully.');
    },
    onError: (e: any) => Alert.alert('Approve failed', e?.message || 'Try again'),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/tutors/registrations/${id}/reject`, {}),
    onMutate: (id) => trackId(id, true),
    onSettled: (_d, _e, id) => trackId(id, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      setSelectedTutor(null);
      Alert.alert('Success', 'Tutor application rejected successfully.');
    },
    onError: (e: any) => Alert.alert('Reject failed', e?.message || 'Try again'),
  });

  function handleOpenLinkedin(url?: string) {
    if (!url) return;
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Failed to open LinkedIn profile');
    });
  }

  return (
    <AdminScreen
      title="Tutor approvals"
      subtitle={data ? `${filteredRegistrations.length} applications` : undefined}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12, flexGrow: 0 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {STATUS_FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setStatusFilter(f.key)}
              style={[styles.chip, statusFilter === f.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, statusFilter === f.key && styles.chipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
        {filteredRegistrations.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.onSurfaceVariant} style={{ marginBottom: 12 }} />
            <Text style={styles.emptyText}>No tutor applications found</Text>
          </View>
        ) : (
          filteredRegistrations.map((tutor) => (
            <TouchableOpacity
              key={tutor.id}
              style={styles.card}
              onPress={() => setSelectedTutor(tutor)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.avatarContainer}>
                  {tutor.avatar ? (
                    <Image source={{ uri: tutor.avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]}>
                      <Text style={styles.avatarPlaceholderText}>
                        {tutor.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{tutor.name}</Text>
                  <Text style={styles.cardSubtitle}>{tutor.email}</Text>
                </View>
                <View style={[
                  styles.statusBadge,
                  tutor.status === 'approved' && styles.statusBadgeApproved,
                  tutor.status === 'rejected' && styles.statusBadgeRejected,
                ]}>
                  <Text style={[
                    styles.statusBadgeText,
                    tutor.status === 'approved' && styles.statusBadgeTextApproved,
                    tutor.status === 'rejected' && styles.statusBadgeTextRejected,
                  ]}>
                    {tutor.status.toUpperCase()}
                  </Text>
                </View>
              </View>

              <View style={styles.cardBody}>
                {tutor.qualifications && (
                  <View style={styles.infoRow}>
                    <Ionicons name="school-outline" size={14} color={Colors.onSurfaceVariant} />
                    <Text style={styles.infoText} numberOfLines={1}>{tutor.qualifications}</Text>
                  </View>
                )}
                {tutor.experienceYears !== undefined && (
                  <View style={styles.infoRow}>
                    <Ionicons name="briefcase-outline" size={14} color={Colors.onSurfaceVariant} />
                    <Text style={styles.infoText}>{tutor.experienceYears} Years of Experience</Text>
                  </View>
                )}
                {tutor.subjects && tutor.subjects.length > 0 && (
                  <View style={styles.infoRow}>
                    <Ionicons name="book-outline" size={14} color={Colors.onSurfaceVariant} />
                    <Text style={styles.infoText} numberOfLines={1}>{tutor.subjects.join(', ')}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Detailed View Modal */}
      {selectedTutor && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedTutor(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Tutor Application Details</Text>
                <TouchableOpacity onPress={() => setSelectedTutor(null)}>
                  <Ionicons name="close" size={24} color={Colors.onSurface} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} contentContainerStyle={{ paddingBottom: 24 }}>
                <View style={styles.profileHero}>
                  {selectedTutor.avatar ? (
                    <Image source={{ uri: selectedTutor.avatar }} style={styles.largeAvatar} />
                  ) : (
                    <View style={[styles.largeAvatar, styles.avatarPlaceholder]}>
                      <Text style={styles.largeAvatarPlaceholderText}>
                        {selectedTutor.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.profileName}>{selectedTutor.name}</Text>
                  <Text style={styles.profileEmail}>{selectedTutor.email}</Text>
                  {selectedTutor.phoneNumber && (
                    <Text style={styles.profilePhone}>{selectedTutor.phoneNumber}</Text>
                  )}
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.sectionHeading}>Professional Bio</Text>
                  <Text style={styles.bodyText}>{selectedTutor.bio || 'No bio provided.'}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.sectionHeading}>Academic Qualification</Text>
                  <Text style={styles.bodyText}>{selectedTutor.qualifications || 'No qualifications listed.'}</Text>
                </View>

                {selectedTutor.subjects && selectedTutor.subjects.length > 0 && (
                  <View style={styles.detailSection}>
                    <Text style={styles.sectionHeading}>Subjects to Teach</Text>
                    <View style={styles.subjectsContainer}>
                      {selectedTutor.subjects.map((sub, idx) => (
                        <View key={idx} style={styles.subjectTag}>
                          <Text style={styles.subjectTagText}>{sub}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                <View style={styles.gridDetails}>
                  <View style={styles.gridCell}>
                    <Text style={styles.gridLabel}>Experience</Text>
                    <Text style={styles.gridValue}>{selectedTutor.experienceYears ?? 'N/A'} Years</Text>
                  </View>
                  <View style={styles.gridCell}>
                    <Text style={styles.gridLabel}>Hours Availability</Text>
                    <Text style={styles.gridValue}>{selectedTutor.availableHours || 'N/A'}</Text>
                  </View>
                </View>

                {selectedTutor.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkedinButton}
                    onPress={() => handleOpenLinkedin(selectedTutor.linkedinUrl)}
                  >
                    <Ionicons name="logo-linkedin" size={18} color="#FFFFFF" />
                    <Text style={styles.linkedinButtonText}>View LinkedIn Profile</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>

              {selectedTutor.status === 'pending' && (
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.rejectBtn]}
                    onPress={() => {
                      Alert.alert(
                        'Reject Registration',
                        'Are you sure you want to reject this tutor application?',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Reject',
                            style: 'destructive',
                            onPress: () => rejectMutation.mutate(selectedTutor.id),
                          },
                        ]
                      );
                    }}
                    disabled={pendingIds.has(selectedTutor.id)}
                  >
                    <Text style={[styles.actionButtonText, styles.rejectBtnText]}>Reject</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButton, styles.approveBtn]}
                    onPress={() => {
                      approveMutation.mutate(selectedTutor.id);
                    }}
                    disabled={pendingIds.has(selectedTutor.id)}
                  >
                    <Text style={styles.actionButtonText}>Approve</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </Modal>
      )}
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Colors.radiusFull,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurfaceVariant,
  },
  chipTextActive: {
    color: Colors.onPrimary,
  },
  emptyContainer: {
    paddingVertical: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  avatar: {
    width: 44,
    height: 44,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholderText: {
    fontSize: 15,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onPrimaryContainer,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Colors.radius,
    backgroundColor: Colors.accentWarning + '20',
  },
  statusBadgeApproved: {
    backgroundColor: Colors.accentSuccess + '20',
  },
  statusBadgeRejected: {
    backgroundColor: Colors.accentError + '20',
  },
  statusBadgeText: {
    fontSize: 10,
    fontFamily: 'Lexend_700Bold',
    color: Colors.accentWarning,
  },
  statusBadgeTextApproved: {
    color: Colors.accentSuccess,
  },
  statusBadgeTextRejected: {
    color: Colors.accentError,
  },
  cardBody: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: 12,
    gap: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
  },
  modalBody: {
    padding: 20,
  },
  profileHero: {
    alignItems: 'center',
    marginBottom: 20,
  },
  largeAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 12,
  },
  largeAvatarPlaceholderText: {
    fontSize: 24,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onPrimaryContainer,
  },
  profileName: {
    fontSize: 20,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
    marginBottom: 2,
  },
  profilePhone: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
  },
  detailSection: {
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.primary,
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
    lineHeight: 20,
  },
  subjectsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  subjectTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.primary + '15',
  },
  subjectTagText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary,
  },
  gridDetails: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  gridCell: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: Colors.radiusLg,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  gridLabel: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
    marginBottom: 4,
  },
  gridValue: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
  },
  linkedinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0077B5',
    borderRadius: Colors.radiusMd,
    height: 44,
    marginTop: 8,
  },
  linkedinButtonText: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
    color: '#FFFFFF',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    backgroundColor: Colors.surface,
  },
  actionButton: {
    flex: 1,
    height: 48,
    borderRadius: Colors.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  actionButtonText: {
    fontSize: 15,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onPrimary,
  },
  rejectBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.accentError,
  },
  rejectBtnText: {
    color: Colors.accentError,
  },
  approveBtn: {
    backgroundColor: Colors.primary,
  },
});
