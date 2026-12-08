// [CAPA DATOS — valores fijos de la app, sin lógica.]
// Ícono y colores de cada categoría en las filas de la lista. Otros es el respaldo.
export const categoryStyles = {
  Alimentos: { icon: 'cart-outline', color: '#08A94E', background: '#DFF8E9' },
  Transporte: { icon: 'car-outline', color: '#087FF5', background: '#E0F0FF' },
  Servicios: { icon: 'wifi-outline', color: '#9C23D5', background: '#F4E5FC' },
  Otros: { icon: 'receipt-outline', color: '#C37500', background: '#FFF3D6' },
};

export const categoryStyle = (category) => categoryStyles[category] || categoryStyles.Otros;
