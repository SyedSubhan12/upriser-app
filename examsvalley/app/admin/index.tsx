import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import AdminOverview from '@/components/screens/AdminOverview';
import { RoleGuard } from '@/components/RoleGuard';

export default function AdminHome() {
  const router = useRouter();
  const { user } = useAuth();

  const sections = [
    { title: 'Users', route: '/admin/users', icon: 'people-outline' },
    { title: 'Teacher approvals', route: '/admin/teachers-pending', icon: 'hourglass-outline' },
    { title: 'Tutor approvals', route: '/admin/tutors-pending', icon: 'briefcase-outline' },
    { title: 'Material approvals', route: '/admin/materials-pending', icon: 'document-text-outline' },
    { title: 'MCQ review', route: '/admin/mcq-review', icon: 'checkbox-outline' },
    { title: 'Content management', route: '/admin/content-management', icon: 'library-outline' },
  ];

  return (
    <RoleGuard allow={['admin']}> 
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
        <AdminOverview />
        <Text style={styles.sectionHeader}>Admin tools</Text>
        {sections.map((sec) => (
          <TouchableOpacity
            key={sec.title}
            style={styles.sectionCard}
            onPress={() => router.push(sec.route as any)}
          >
            <View style={styles.sectionIcon}>
              <Ionicons name={sec.icon as any} size={20} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>{sec.title}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </RoleGuard>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  sectionHeader: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, marginTop: 24, marginBottom: 12, textTransform: 'uppercase' },
  sectionCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle, marginHorizontal: 16, marginBottom: 8 },
  sectionIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 15, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
});
