
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export type Student = {
  id: string;
  name: string;
  department: string;
  mark: number;
  description?: string;
};

export default function StudentRow({
  student,
}: {
  student: Student;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.details}>
        <Text style={styles.name}>
          {student.name}
        </Text>

        <Text style={styles.department}>
          {student.department}
        </Text>

        {student.description && (
          <Text style={styles.description}>
            {student.description}
          </Text>
        )}
      </View>

      <Text style={styles.mark}>
        {student.mark}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 75,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
    backgroundColor: '#fff',
  },
  details: {
    flex: 1,
    gap: 5,
    marginRight: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },
  department: {
    fontSize: 13,
    color: '#666',
  },
  description: {
    fontSize: 14,
    color: '#444',
  },
  mark: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2463eb',
  },
});
