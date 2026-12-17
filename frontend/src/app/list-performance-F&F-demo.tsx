
import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';

type Student = {
  id: string;
  name: string;
  email: string;
  department: string;
};

const STUDENTS: Student[] = Array.from(
  { length: 10000 },
  (_, index) => ({
    id: String(index + 1),
    name: `Student ${index + 1}`,
    email: `student${index + 1}@college.com`,
    department:
      index % 3 === 0
        ? 'Computer Science'
        : index % 3 === 1
        ? 'Information Technology'
        : 'Electronics',
  })
);

function StudentRow({ item }: { item: Student }) {
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{item.name}</Text>
      <Text style={styles.email}>{item.email}</Text>
      <Text style={styles.department}>{item.department}</Text>
    </View>
  );
}

export default function ListPerformanceDemo() {
  const [useFlashList, setUseFlashList] = useState(false);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={styles.title}>
          List Performance Comparison
        </Text>

        <Text style={styles.subtitle}>
          10,000 Students · Same Data · Same UI
        </Text>
      </View>

      <View style={styles.switchContainer}>
        <Pressable
          style={[
            styles.switchButton,
            !useFlashList && styles.activeButton,
          ]}
          onPress={() => setUseFlashList(false)}
        >
          <Text
            style={[
              styles.switchText,
              !useFlashList && styles.activeText,
            ]}
          >
            FlatList
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.switchButton,
            useFlashList && styles.activeButton,
          ]}
          onPress={() => setUseFlashList(true)}
        >
          <Text
            style={[
              styles.switchText,
              useFlashList && styles.activeText,
            ]}
          >
            FlashList
          </Text>
        </Pressable>
      </View>

      <View style={styles.info}>
        <Text style={styles.infoText}>
          Currently testing: {useFlashList ? 'FlashList' : 'FlatList'}
        </Text>
      </View>

      {useFlashList ? (
        <FlashList
          key="flashlist"
          data={STUDENTS}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <StudentRow item={item} />}
        />
      ) : (
        <FlatList
          key="flatlist"
          data={STUDENTS}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <StudentRow item={item} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },

  header: {
    backgroundColor: '#172554',
    padding: 20,
  },

  title: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },

  subtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginTop: 6,
  },

  switchContainer: {
    flexDirection: 'row',
    margin: 12,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 4,
  },

  switchButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
    borderRadius: 8,
  },

  activeButton: {
    backgroundColor: '#172554',
  },

  switchText: {
    fontWeight: 'bold',
    color: '#475569',
  },

  activeText: {
    color: '#FFFFFF',
  },

  info: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },

  infoText: {
    fontSize: 13,
    color: '#64748B',
  },

  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 10,
    padding: 16,
    borderRadius: 10,
  },

  name: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#172554',
  },

  email: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 5,
  },

  department: {
    fontSize: 14,
    color: '#2563EB',
    marginTop: 8,
  },
});

// Observation	              FlatList	                 FlashList
// -------------------      ---------------------      --------------------
// Scrolling smoothness	    Some lag	                  Smooth
// Scroll response	       Takes time	                  Faster
// Scrollbar size	    Changes while scrolling	More    consistent
// 10,000 records	       Noticeable delay      	 Smoother experience

// Why did this happen?
// 1. FlatList scrolling delay?
// FlatList uses virtualization. It renders visible items and additional items around the viewport. 
// As you scroll, it may need to render more items, which can cause occasional delays.

// 2. FlashList smooth scrolling?
// FlashList recycles existing item views. When an item scrolls out of view, 
// its view can be reused for another item rather than creating a new one from scratch. 
// This can reduce rendering work and improve scrolling smoothness.

// 3. Why does the scrollbar size change?
// The scrollbar thumb is based partly on the list's estimated or measured content size.
// As FlatList renders and measures more rows, its estimate of the total content height can change. 
// That can make the scrollbar thumb appear to change size during scrolling.

// What you learned
// ----------------------------------
// You have now practically explored:
// - List virtualization
// - View recycling
// - Large-list rendering performance
// - Scroll performance differences
// - Why choosing the right list component matters