import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import ExpenseSheet from '../components/ExpenseSheet';
import { useExpenses } from '../context/ExpensesContext';
import { formatAmount, formatDate } from '../utils/expense';
import { colors, fonts, styles } from '../styles';

export default function ExpenseDetailScreen({ route, navigation }) {
  const { expenses, isLoaded, removeExpense } = useExpenses();
  const expense = expenses.find((item) => item.id === route.params?.expenseId);

  function confirmRemoval(id) {
    const message = '¿Querés eliminar este gasto?';
    function remove() {
      removeExpense(id);
      navigation.popTo('Tabs', { screen: 'Gastos' });
    }
    if (Platform.OS === 'web') {
      if (window.confirm(message)) remove();
      return;
    }
    Alert.alert('Eliminar gasto', message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: remove },
    ]);
  }

  return (
    <ExpenseSheet title="Detalle del gasto" navigation={navigation}>
      {!isLoaded ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando gasto" />
      ) : expense ? (
        <>
          <Text style={localStyles.title}>{expense.title}</Text>
          <View style={[styles.card, localStyles.card]}>
            <Text style={styles.label}>MONTO</Text>
            <Text style={styles.amount}>{formatAmount(expense.amount)}</Text>
            <View style={localStyles.divider} />
            <View style={localStyles.row}>
              <Text style={styles.label}>CATEGORÍA</Text>
              <Text style={localStyles.category}>{expense.category}</Text>
            </View>
            <View style={localStyles.row}>
              <Text style={styles.label}>FECHA</Text>
              <Text style={styles.muted}>{formatDate(expense.createdAt)}</Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => confirmRemoval(expense.id)} style={localStyles.deleteButton}>
            <Text style={localStyles.deleteLabel}>Eliminar gasto</Text>
          </Pressable>
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.subtitle}>No se encontró el gasto</Text>
          <Text style={styles.muted}>Volvé a la lista para elegir otro movimiento.</Text>
        </View>
      )}
    </ExpenseSheet>
  );
}

const localStyles = StyleSheet.create({
  title: { color: colors.text, fontFamily: fonts.extraBold, fontSize: 26, lineHeight: 33, letterSpacing: -0.8 },
  card: { padding: 18, gap: 10 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  category: { color: colors.primary, fontFamily: fonts.bold, fontSize: 13, backgroundColor: colors.surfaceStrong, borderRadius: 99, overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 7 },
  deleteButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  deleteLabel: { color: colors.notification, fontFamily: fonts.bold, fontSize: 14 },
});
