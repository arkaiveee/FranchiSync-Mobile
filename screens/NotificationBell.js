import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { apiFetch } from '../api/api';

export default function NotificationBell({ borderColor = '#2c5c16' }) {
  const navigation = useNavigation();
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnread = useCallback(async () => {
    try {
      const userId = await AsyncStorage.getItem('userId');
      if (!userId) return;
      const notifs = await apiFetch(`/notifications?userId=${userId}`, { method: 'GET' });
      if (Array.isArray(notifs)) {
        setUnreadCount(notifs.filter(n => !n.is_read).length);
      }
    } catch (e) {
      console.log('NotificationBell error:', e);
    }
  }, []);

  // Load on mount + refresh every time the screen regains focus
  useEffect(() => {
    loadUnread();
    const unsub = navigation.addListener('focus', loadUnread);
    return unsub;
  }, [navigation, loadUnread]);

  return (
    <TouchableOpacity
      style={s.iconBtn}
      activeOpacity={0.8}
      onPress={() => navigation.navigate('Notifications')}
    >
      <Ionicons name="notifications-outline" size={17} color="#FFFFFF" />
      {unreadCount > 0 && (
        <View style={[s.badge, { borderColor }]}>
          <Text style={s.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  iconBtn: {
    width: 36, height: 36, borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  badge: {
    position: 'absolute', top: -4, right: -4,
    backgroundColor: '#dc2626', borderRadius: 9,
    minWidth: 16, height: 16,
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 4, borderWidth: 1.5,
  },
  badgeText: { color: '#FFFFFF', fontSize: 8.5, fontFamily: 'PlusJakartaSans_700Bold' },
});