import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, Alert, TextInput, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';
import * as Haptics from 'expo-haptics';
import { api } from '@/lib/api';

interface UserStats {
  totalSessions?: number;
  totalCorrect?: number;
  totalQuestions?: number;
  averageScore?: number;
}

interface EditProfileData {
  name: string;
}

interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editLoading, setEditLoading] = useState(false);
  const [cpData, setCpData] = useState<ChangePasswordData>({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [cpLoading, setCpLoading] = useState(false);
  const [showPwCurrent, setShowPwCurrent] = useState(false);
  const [showPwNew, setShowPwNew] = useState(false);

  const { data: stats } = useQuery<UserStats>({
    queryKey: ['user-stats', user?.id],
    queryFn: async () => {
      try {
        const sessions = await api.get<any[]>('/api/mcq/sessions');
        const completed = sessions.filter((s: any) => s.completedAt);
        const totalQ = completed.reduce((a: number, s: any) => a + (s.totalQuestions || 0), 0);
        const totalC = completed.reduce((a: number, s: any) => a + (s.correctCount || 0), 0);
        return {
          totalSessions: completed.length,
          totalCorrect: totalC,
          totalQuestions: totalQ,
          averageScore: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0,
        };
      } catch {
        return {};
      }
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  async function handleLogout() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await logout();
  }

  async function handleSaveProfile() {
    if (!editName.trim()) {
      Alert.alert('Error', 'Name cannot be empty.');
      return;
    }
    setEditLoading(true);
    try {
      await api.patch(`/api/users/${user?.id}`, { name: editName.trim() });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      setShowEditProfile(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to update profile. Please try again.');
    } finally {
      setEditLoading(false);
    }
  }

  async function handleChangePassword() {
    if (!cpData.currentPassword || !cpData.newPassword || !cpData.confirmPassword) {
      Alert.alert('Error', 'Please fill in all password fields.');
      return;
    }
    if (cpData.newPassword !== cpData.confirmPassword) {
      Alert.alert('Error', 'New passwords do not match.');
      return;
    }
    if (cpData.newPassword.length < 8) {
      Alert.alert('Error', 'New password must be at least 8 characters.');
      return;
    }
    setCpLoading(true);
    try {
      await api.post('/api/auth/change-password', {
        currentPassword: cpData.currentPassword,
        newPassword: cpData.newPassword,
      });
      setShowChangePassword(false);
      setCpData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      Alert.alert('Success', 'Password changed successfully.');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to change password. Please check your current password.');
    } finally {
      setCpLoading(false);
    }
  }

  const initials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() ?? 'U';
  const isEducator = user?.role === 'educator';

  const router = useRouter();

  const MENU_SECTIONS = [
    {
      title: 'Account',
      items: [
        {
          label: 'Edit Profile',
          icon: 'person-outline',
          color: Colors.primary,
          onPress: () => { setEditName(user?.name || ''); setShowEditProfile(true); },
        },
        {
          label: 'Change Password',
          icon: 'lock-closed-outline',
          color: Colors.primary,
          onPress: () => { setCpData({ currentPassword: '', newPassword: '', confirmPassword: '' }); setShowChangePassword(true); },
        },
        {
          label: 'Notification Settings',
          icon: 'notifications-outline',
          color: Colors.primary,
          onPress: () => Alert.alert('Coming Soon', 'Notification settings will be available in the next update.'),
        },
      ],
    },
    {
      title: 'Learning',
      items: [
        {
          label: 'My Results',
          icon: 'bar-chart-outline',
          color: Colors.secondary,
          onPress: () => router.push('/(tabs)/results'),
        },
        {
          label: 'Saved Quizzes',
          icon: 'bookmark-outline',
          color: Colors.secondary,
          onPress: () => Alert.alert('Coming Soon', 'Saved quizzes will be available in the next update.'),
        },
        {
          label: 'Study Schedule',
          icon: 'calendar-outline',
          color: Colors.secondary,
          onPress: () => Alert.alert('Coming Soon', 'Study schedule will be available in the next update.'),
        },
        {
          label: 'Downloads',
          icon: 'cloud-download-outline',
          color: Colors.secondary,
          onPress: () => Alert.alert('Coming Soon', 'Download management will be available in the next update.'),
        },
      ],
    },
    {
      title: 'Support',
      items: [
        {
          label: 'Help Center',
          icon: 'help-circle-outline',
          color: Colors.onSurfaceVariant,
          onPress: () => Alert.alert('Help Center', 'For assistance, contact us at:\nsupport@examsvalley.com'),
        },
        {
          label: 'Report a Problem',
          icon: 'flag-outline',
          color: Colors.onSurfaceVariant,
          onPress: () => Alert.alert('Report a Problem', 'Email your report to:\nbugs@examsvalley.com'),
        },
        {
          label: 'About ExamsValley',
          icon: 'information-circle-outline',
          color: Colors.onSurfaceVariant,
          onPress: () => Alert.alert('About ExamsValley', 'ExamsValley v1.0.0\n\nYour path to exam success.\n\nBuilt with Cambridge IGCSE & A-Level students in mind.'),
        },
      ],
    },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        <View style={styles.profileHero}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={[styles.roleDot, { backgroundColor: isEducator ? Colors.tertiary : Colors.secondary }]} />
          </View>
          <Text style={styles.userName}>{user?.name ?? 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email ?? ''}</Text>
          <View style={[styles.roleBadge, { backgroundColor: isEducator ? Colors.tertiary + '18' : Colors.primary + '18' }]}>
            <Text style={[styles.roleBadgeText, { color: isEducator ? Colors.tertiary : Colors.primary }]}>
              {isEducator ? 'Educator' : 'Student'}
            </Text>
          </View>
        </View>

        {!isEducator && (
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{stats?.totalSessions ?? '—'}</Text>
              <Text style={styles.statLbl}>Sessions</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{stats?.averageScore != null ? `${stats.averageScore}%` : '—'}</Text>
              <Text style={styles.statLbl}>Avg Score</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{stats?.totalCorrect ?? '—'}</Text>
              <Text style={styles.statLbl}>Correct</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{stats?.totalQuestions ?? '—'}</Text>
              <Text style={styles.statLbl}>Questions</Text>
            </View>
          </View>
        )}

        {MENU_SECTIONS.map((section, si) => (
          <View key={si} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionCard}>
              {section.items.map((item, ii) => (
                <TouchableOpacity
                  key={ii}
                  style={[styles.menuRow, ii < section.items.length - 1 && styles.menuRowBorder]}
                  activeOpacity={0.7}
                  onPress={item.onPress}
                >
                  <View style={[styles.menuIcon, { backgroundColor: item.color + '18' }]}>
                    <Ionicons name={item.icon as any} size={18} color={item.color} />
                  </View>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={18} color={Colors.accentError} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>ExamsValley v1.0.0</Text>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={showEditProfile} animationType="slide" transparent presentationStyle="overFullScreen">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setShowEditProfile(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>Full Name</Text>
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={18} color={Colors.outline} style={{ marginRight: 8 }} />
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Your full name"
                placeholderTextColor={Colors.outlineVariant}
                autoCapitalize="words"
              />
            </View>
            <Text style={styles.fieldNote}>Email cannot be changed. Contact support if needed.</Text>
            <TouchableOpacity
              style={[styles.saveBtn, editLoading && { opacity: 0.7 }]}
              onPress={handleSaveProfile}
              disabled={editLoading}
            >
              {editLoading
                ? <ActivityIndicator color={Colors.onPrimary} />
                : <Text style={styles.saveBtnText}>Save Changes</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={showChangePassword} animationType="slide" transparent presentationStyle="overFullScreen">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setShowChangePassword(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
            {[
              { label: 'Current Password', key: 'currentPassword', show: showPwCurrent, toggle: () => setShowPwCurrent(v => !v) },
              { label: 'New Password', key: 'newPassword', show: showPwNew, toggle: () => setShowPwNew(v => !v) },
              { label: 'Confirm New Password', key: 'confirmPassword', show: showPwNew, toggle: () => setShowPwNew(v => !v) },
            ].map(field => (
              <View key={field.key}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="lock-closed-outline" size={18} color={Colors.outline} style={{ marginRight: 8 }} />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={(cpData as any)[field.key]}
                    onChangeText={v => setCpData(d => ({ ...d, [field.key]: v }))}
                    placeholder="••••••••"
                    placeholderTextColor={Colors.outlineVariant}
                    secureTextEntry={!field.show}
                  />
                  <TouchableOpacity onPress={field.toggle} style={{ padding: 4 }}>
                    <Ionicons name={field.show ? 'eye-off-outline' : 'eye-outline'} size={18} color={Colors.outline} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            <TouchableOpacity
              style={[styles.saveBtn, cpLoading && { opacity: 0.7 }]}
              onPress={handleChangePassword}
              disabled={cpLoading}
            >
              {cpLoading
                ? <ActivityIndicator color={Colors.onPrimary} />
                : <Text style={styles.saveBtnText}>Change Password</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  profileHero: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: Colors.surface,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary },
  roleDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  userName: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  userEmail: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 10 },
  roleBadge: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: Colors.radiusFull },
  roleBadgeText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold' },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingVertical: 16,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  statLbl: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: Colors.borderSubtle },
  section: { marginBottom: 16, paddingHorizontal: 16 },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  sectionCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle },
  menuIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.accentError + '40',
    borderRadius: Colors.radiusLg,
    paddingVertical: 14,
    backgroundColor: Colors.accentError + '08',
  },
  logoutText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.accentError },
  version: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.outlineVariant,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
    marginTop: 12,
  },
  fieldNote: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 6,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: Colors.radiusMd,
    paddingHorizontal: 12,
    minHeight: 48,
    marginBottom: 4,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
    paddingVertical: 0,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Colors.radiusMd,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  saveBtnText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
});
