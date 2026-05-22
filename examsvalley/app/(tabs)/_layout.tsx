import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { useRoleRoutes } from '@/hooks/useRoleRoutes';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabsLayout() {
  const { tabs } = useRoleRoutes();

    const insets = useSafeAreaInsets();
    
    return (
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.onSurfaceVariant,
          tabBarStyle: {
            backgroundColor: Colors.surface,
            borderTopColor: Colors.borderSubtle,
            borderTopWidth: 1,
            // Dynamic height based on insets
            height: Platform.OS === 'web' ? 84 : 64 + insets.bottom,
            paddingBottom: Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 10),
            paddingTop: 8,
            elevation: 0,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.05,
            shadowRadius: 8,
          },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: 'SourceSans3_600SemiBold',
          letterSpacing: 0.3,
        },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            href: tab.visible ? undefined : null,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons 
                name={(focused ? tab.focusedIcon : tab.icon) as any} 
                size={22} 
                color={color} 
              />
            ),
          }}
        />
      ))}
      {/* Results is accessible from Profile — hidden from the tab bar */}
      <Tabs.Screen
        name="results"
        options={{ href: null }}
      />
    </Tabs>
  );
}
