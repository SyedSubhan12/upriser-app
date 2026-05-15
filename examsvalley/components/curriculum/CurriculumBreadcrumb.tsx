import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

export interface BreadcrumbItem {
  label: string;
  onPress?: () => void;
}

interface Props {
  items: BreadcrumbItem[];
}

export function CurriculumBreadcrumb({ items }: Props) {
  if (items.length <= 1) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bar}
      contentContainerStyle={styles.content}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={idx}>
            <TouchableOpacity
              onPress={item.onPress}
              disabled={isLast || !item.onPress}
              activeOpacity={0.6}
            >
              <Text style={[styles.item, isLast && styles.itemActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
            {!isLast && (
              <Ionicons name="chevron-forward" size={13} color={Colors.outlineVariant} style={styles.sep} />
            )}
          </React.Fragment>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    maxHeight: 40,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 4,
  },
  item: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  itemActive: {
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textPrimary,
  },
  sep: { marginHorizontal: 2 },
});
