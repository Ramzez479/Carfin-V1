import React, { useCallback, useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  TextInput,
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  Alert,
  RefreshControl,
  ActivityIndicator,
  Platform
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { supabase } from '../supabase';
import { useUser } from '../hooks/useUser';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';

const currency = (n) =>
  typeof n === 'number'
    ? n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })
    : '';

const fallback = 'https://images.unsplash.com/photo-1549924231-f129b911e442?q=80&w=800&auto=format&fit=crop';

export default function VehicleView() {
  const router = useRouter();
  const { id, openExpense } = useLocalSearchParams();
  const { user } = useUser();
  
  const [vehicle, setVehicle] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addedByUser, setAddedByUser] = useState(null);
  const [expenseUsersMap, setExpenseUsersMap] = useState({});
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseType, setExpenseType] = useState('');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDateInput, setExpenseDateInput] = useState('');
  const [expenseNotes, setExpenseNotes] = useState('');

  const [isEditingVehicle, setIsEditingVehicle] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({
    plates: '',
    mileage: '',
    purchase_price: '',
    vin: '',
    engine_number: '',
    owner_name: '',
    purchase_date: '',
    invoice_type: '',
    adeudo_mxn: '',
    num_owners: '',
    notes: ''
  });
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [statusType, setStatusType] = useState(null);
  const [photoUploading, setPhotoUploading] = useState(false);

  useEffect(() => {
    // Si venimos desde el Home con openExpense=1/true, abrimos el formulario
    if (openExpense && (openExpense === '1' || openExpense === 'true')) {
      setShowExpenseForm(true);
    }
  }, [openExpense]);
  const [showDeleteVehicleModal, setShowDeleteVehicleModal] = useState(false);
  const [deleteVehicleConfirmChecked, setDeleteVehicleConfirmChecked] = useState(false);
  const [deleteVehicleLoading, setDeleteVehicleLoading] = useState(false);

  const [showDeleteExpenseModal, setShowDeleteExpenseModal] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [deleteExpenseLoading, setDeleteExpenseLoading] = useState(false);

  // Fetch vehicle details
  const fetchVehicleDetails = useCallback(async () => {
    if (!id) return;
    
    setLoading(true);
    try {
      const vehicleId = id;
      // Fetch vehicle with all details including mileage and num_owners
      const { data: vehicleData, error: vehicleError } = await supabase
        .from('vehicles')
        .select('*')
        .eq('id', id)
        .single();

      if (vehicleError) {
        console.error('Error fetching vehicle:', vehicleError);
        Alert.alert('Error', 'No se pudo cargar la información del vehículo');
        return;
      }

      setVehicle(vehicleData);

      // Fetch "added by" user profile (app_users.user_id)
      if (vehicleData?.added_by) {
        const { data: profileData, error: profileError } = await supabase
          .from('app_users')
          .select('full_name, profile_photo_url')
          .eq('user_id', vehicleData.added_by)
          .maybeSingle();
        if (!profileError) {
          setAddedByUser(profileData ?? null);
        } else {
          setAddedByUser(null);
        }
      } else {
        setAddedByUser(null);
      }

      // Fetch vehicle expenses
      const { data: expensesData, error: expensesError } = await supabase
        .from('expenses')
        .select('*')
        .eq('vehicle_id', id)
        .order('expense_date', { ascending: false });

      if (!expensesError) {
        setExpenses(expensesData || []);
        // Fetch names for expense added_by users
        const userIds = Array.from(new Set((expensesData || []).map(e => e.added_by).filter(Boolean)));
        if (userIds.length) {
          const { data: expenseUsers, error: usersError } = await supabase
            .from('app_users')
            .select('user_id, full_name')
            .in('user_id', userIds);
          if (!usersError && Array.isArray(expenseUsers)) {
            const map = {};
            expenseUsers.forEach(u => { map[u.user_id] = u.full_name; });
            setExpenseUsersMap(map);
          } else {
            setExpenseUsersMap({});
          }
        } else {
          setExpenseUsersMap({});
        }
      } else {
        console.error('Error fetching expenses:', expensesError);
      }

    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Ocurrió un error al cargar los datos');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchVehicleDetails();
  }, [fetchVehicleDetails]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchVehicleDetails();
    setRefreshing(false);
  }, [fetchVehicleDetails]);

  // Calculate expense summaries
  const getExpenseSummary = () => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    const monthlyExpenses = expenses.filter(expense => {
      const expenseDate = new Date(expense.expense_date);
      return expenseDate.getMonth() === currentMonth && expenseDate.getFullYear() === currentYear;
    });

    const totalExpenses = expenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
    const monthlyTotal = monthlyExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
    const recentExpenses = expenses.slice(0, 3);

    return {
      monthlyTotal,
      totalExpenses,
      recentExpenses
    };
  };

  const { monthlyTotal, totalExpenses, recentExpenses } = getExpenseSummary();

  const handleEditVehicle = () => {
    if (!vehicle) return;
    setVehicleForm({
      plates: vehicle.plates || '',
      mileage: vehicle.mileage != null ? String(vehicle.mileage) : '',
      purchase_price: vehicle.purchase_price != null ? String(vehicle.purchase_price) : '',
      vin: vehicle.vin || '',
      engine_number: vehicle.engine_number || '',
      owner_name: vehicle.owner_name || '',
      purchase_date: vehicle.purchase_date ? new Date(vehicle.purchase_date).toISOString().slice(0,10) : '',
      invoice_type: vehicle.invoice_type || '',
      adeudo_mxn: vehicle.adeudo_mxn != null ? String(vehicle.adeudo_mxn) : '',
      num_owners: vehicle.num_owners != null ? String(vehicle.num_owners) : '',
      notes: vehicle.notes || ''
    });
    setIsEditingVehicle(true);
  };

  const cancelEditVehicle = () => {
    setIsEditingVehicle(false);
  };

  const saveVehicleChanges = async () => {
    if (!vehicle) return;
    setVehicleSaving(true);
    setStatusMessage(null);
    setStatusType(null);
    try {
      const payload = {
        plates: vehicleForm.plates?.trim() || null,
        mileage: vehicleForm.mileage ? parseInt(vehicleForm.mileage, 10) : null,
        purchase_price: vehicleForm.purchase_price ? parseFloat(vehicleForm.purchase_price) : null,
        vin: vehicleForm.vin?.trim() || null,
        engine_number: vehicleForm.engine_number?.trim() || null,
        owner_name: vehicleForm.owner_name?.trim() || null,
        purchase_date: vehicleForm.purchase_date ? vehicleForm.purchase_date : null,
        invoice_type: vehicleForm.invoice_type?.trim() || null,
        adeudo_mxn: vehicleForm.adeudo_mxn ? parseFloat(vehicleForm.adeudo_mxn) : null,
        num_owners: vehicleForm.num_owners ? parseInt(vehicleForm.num_owners, 10) : null,
        notes: vehicleForm.notes?.trim() || null
      };
      const { error } = await supabase
        .from('vehicles')
        .update(payload)
        .eq('id', vehicle.id);
      if (error) {
        setStatusMessage(`No se pudo guardar los cambios del vehículo: ${error.message ?? ''}`);
        setStatusType('error');
        return;
      }
      setStatusMessage('Cambios guardados');
      setStatusType('success');
      setIsEditingVehicle(false);
      await fetchVehicleDetails();
    } catch (e) {
      console.error('saveVehicleChanges error:', e);
      setStatusMessage(`Ocurrió un error al guardar: ${e?.message ?? ''}`);
      setStatusType('error');
    } finally {
      setVehicleSaving(false);
    }
  };

  const changeVehiclePhoto = async () => {
    if (!vehicle) return;
    try {
      setPhotoUploading(true);

      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          setStatusMessage('Se requiere permiso para acceder a la galería.');
          setStatusType('error');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true
      });

      if (result.canceled || !result.assets || !result.assets.length) return;

      const asset = result.assets[0];
      const base64Data = asset.base64;
      if (!base64Data) {
        setStatusMessage('No se pudo leer la imagen seleccionada.');
        setStatusType('error');
        return;
      }

      const uri = asset.uri || '';
      const extMatch = uri.split('?')[0].split('#')[0].split('.');
      const ext = extMatch.length > 1 ? extMatch.pop().toLowerCase() : 'jpg';
      const contentType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

      const filePath = `vehicles/${user?.id || 'anon'}/${vehicle.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase
        .storage
        .from('vehicle-photos')
        .upload(filePath, decode(base64Data), {
          contentType,
          upsert: true
        });

      if (uploadError) {
        setStatusMessage(`No se pudo subir la foto: ${uploadError.message ?? ''}`);
        setStatusType('error');
        return;
      }

      const { data: publicData } = supabase
        .storage
        .from('vehicle-photos')
        .getPublicUrl(filePath);

      const newUrl = publicData?.publicUrl;
      if (!newUrl) {
        setStatusMessage('No se pudo obtener la URL pública de la foto.');
        setStatusType('error');
        return;
      }

      const remaining = Array.isArray(vehicle.photos) ? vehicle.photos.slice(1) : [];
      const newPhotos = [newUrl, ...remaining];

      const { error: updateError } = await supabase
        .from('vehicles')
        .update({ photos: newPhotos })
        .eq('id', vehicle.id);

      if (updateError) {
        setStatusMessage(`No se pudo actualizar la foto: ${updateError.message ?? ''}`);
        setStatusType('error');
        return;
      }

      setStatusMessage('Foto actualizada');
      setStatusType('success');
      await fetchVehicleDetails();
    } catch (err) {
      console.error('changeVehiclePhoto error:', err);
      setStatusMessage(`Error al actualizar la foto: ${err?.message ?? ''}`);
      setStatusType('error');
    } finally {
      setPhotoUploading(false);
    }
  };

  const openDeleteVehicleModal = () => {
    setDeleteVehicleConfirmChecked(false);
    setShowDeleteVehicleModal(true);
  };

  const cancelDeleteVehicle = () => {
    setShowDeleteVehicleModal(false);
  };

  const confirmDeleteVehicle = async () => {
    if (!id || !deleteVehicleConfirmChecked) return;
    setDeleteVehicleLoading(true);
    try {
      // Eliminar gastos vinculados primero (por si no hay cascada)
      await supabase
        .from('expenses')
        .delete()
        .eq('vehicle_id', id);

      const { error } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', id);
      if (error) {
        setStatusMessage('No se pudo eliminar el vehículo');
        setStatusType('error');
        return;
      }
      setStatusMessage('Vehículo eliminado');
      setStatusType('success');
      setShowDeleteVehicleModal(false);
      router.back();
    } catch (error) {
      console.error('confirmDeleteVehicle error:', error);
      setStatusMessage('Ocurrió un error al eliminar el vehículo');
      setStatusType('error');
    } finally {
      setDeleteVehicleLoading(false);
    }
  };

  const handleSellVehicle = () => {
    Alert.alert(
      'Vender Vehículo',
      '¿Estás seguro de que deseas marcar este vehículo como vendido?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Vender', 
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('vehicles')
                .update({ status: 'vendido' })
                .eq('id', id);
              
              if (error) {
                Alert.alert('Error', 'No se pudo actualizar el estado del vehículo');
                return;
              }
              
              Alert.alert('Éxito', 'Vehículo marcado como vendido');
              fetchVehicleDetails();
            } catch (error) {
              Alert.alert('Error', 'Ocurrió un error al actualizar el vehículo');
            }
          }
        }
      ]
    );
  };

  const handleDeleteVehicle = () => {
    Alert.alert(
      'Eliminar Vehículo',
      '¿Estás seguro de que deseas eliminar este vehículo? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Eliminar', 
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('vehicles')
                .delete()
                .eq('id', id);
              
              if (error) {
                Alert.alert('Error', 'No se pudo eliminar el vehículo');
                return;
              }
              
              Alert.alert('Éxito', 'Vehículo eliminado correctamente');
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Ocurrió un error al eliminar el vehículo');
            }
          }
        }
      ]
    );
  };

  // Expense form handlers (inside component scope)
  const resetExpenseForm = () => {
    setEditingExpense(null);
    setExpenseType('');
    setExpenseDescription('');
    setExpenseAmount('');
    setExpenseDateInput('');
    setExpenseNotes('');
    setShowExpenseForm(false);
  };

  const openAddExpenseForm = () => {
    setEditingExpense(null);
    setShowExpenseForm(true);
  };

  const openEditExpenseForm = (expense) => {
    setEditingExpense(expense);
    setExpenseType(expense.expense_type || '');
    setExpenseDescription(expense.description || '');
    setExpenseAmount(String(expense.amount || ''));
    setExpenseDateInput(expense.expense_date || '');
    setExpenseNotes(expense.notes || '');
    setShowExpenseForm(true);
  };

  const submitExpense = async () => {
    if (!vehicle || !user) {
      setStatusMessage('Error: No hay vehículo o usuario en sesión');
      setStatusType('error');
      return;
    }
    setFormLoading(true);
    try {
      const dateToUse = expenseDateInput?.trim()
        ? expenseDateInput.trim()
        : `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}-${String(new Date().getDate()).padStart(2,'0')}`;

      const payload = {
        vehicle_id: vehicle.id,
        description: (expenseDescription || '').trim(),
        amount: expenseAmount ? parseFloat(expenseAmount) : 0,
        expense_type: (expenseType || '').trim() || 'general',
        added_by: user.id,
        expense_date: dateToUse,
        notes: expenseNotes?.trim() || null,
      };

      if (!payload.description || !payload.expense_type || !payload.amount || payload.amount < 0) {
        setStatusMessage('Validación: Completa descripción, tipo y monto válido');
        setStatusType('error');
        setFormLoading(false);
        return;
      }

      if (editingExpense?.id) {
        const { error } = await supabase
          .from('expenses')
          .update(payload)
          .eq('id', editingExpense.id);
        if (error) {
          setStatusMessage('No se pudo actualizar el gasto');
          setStatusType('error');
        } else {
          setStatusMessage('Gasto actualizado');
          setStatusType('success');
        }
      } else {
        const { error } = await supabase
          .from('expenses')
          .insert([payload]);
        if (error) {
          setStatusMessage('No se pudo agregar el gasto');
          setStatusType('error');
        } else {
          setStatusMessage('Gasto agregado');
          setStatusType('success');
        }
      }

      await fetchVehicleDetails();
      resetExpenseForm();
      setShowExpenseForm(false);
    } catch (error) {
      console.error('submitExpense error:', error);
      setStatusMessage('Ocurrió un error');
      setStatusType('error');
    } finally {
      setFormLoading(false);
    }
  };

  const deleteExpense = (expenseId) => {
    setExpenseToDelete({ id: expenseId });
    setShowDeleteExpenseModal(true);
  };

  const cancelDeleteExpense = () => {
    setShowDeleteExpenseModal(false);
    setExpenseToDelete(null);
  };

  const confirmDeleteExpense = async () => {
    if (!expenseToDelete?.id) return;
    setDeleteExpenseLoading(true);
    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expenseToDelete.id);
      if (error) throw error;
      setStatusMessage('Gasto eliminado');
      setStatusType('success');
      await fetchVehicleDetails();
    } catch (err) {
      console.error('confirmDeleteExpense error:', err);
      setStatusMessage('No se pudo eliminar el gasto');
      setStatusType('error');
    } finally {
      setDeleteExpenseLoading(false);
      setShowDeleteExpenseModal(false);
      setExpenseToDelete(null);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00d19d" />
          <Text style={styles.loadingText}>Cargando detalles del vehículo...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!vehicle) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>No se encontró el vehículo</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const firstPhoto = Array.isArray(vehicle.photos) && vehicle.photos.length ? vehicle.photos[0] : fallback;
  const statusLabel = vehicle.status === 'vendido' ? 'Vendido' : vehicle.status === 'apartado' ? 'Apartado' : 'Activo';
  const statusColor = vehicle.status === 'vendido' ? '#3b3b3b' : vehicle.status === 'apartado' ? '#a97a00' : '#0b6b4f';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView 
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00d19d" />}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backIcon}>
            <Ionicons name="chevron-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Detalle del Vehículo</Text>
          {isEditingVehicle ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={saveVehicleChanges} style={styles.editButton} disabled={vehicleSaving}>
                <Text style={styles.editButtonText}>{vehicleSaving ? 'Guardando…' : 'Guardar'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={cancelEditVehicle} style={[styles.editButton, { backgroundColor: '#1c1f22', borderWidth: 1, borderColor: '#00d19d' }]}>
                <Text style={[styles.editButtonText, { color: '#00d19d' }]}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={handleEditVehicle} style={styles.editButton}>
              <Text style={styles.editButtonText}>Editar</Text>
            </TouchableOpacity>
          )}
        </View>
        {statusMessage && (
          <View style={[styles.statusBanner, { borderColor: statusType === 'error' ? '#dc2626' : '#00d19d', backgroundColor: statusType === 'error' ? '#1a1a1a' : '#14221d' }]}>
            <Text style={styles.statusBannerText}>{statusMessage}</Text>
          </View>
        )}

        {/* Vehicle Image */}
        <View style={styles.imageContainer}>
          <Image source={{ uri: firstPhoto }} style={styles.vehicleImage} />
          {isEditingVehicle && (
            <TouchableOpacity style={styles.changePhotoButton} onPress={changeVehiclePhoto} disabled={photoUploading} activeOpacity={0.85}>
              <Ionicons name="camera" size={16} color="#ffffff" />
              <Text style={styles.changePhotoText}>{photoUploading ? 'Subiendo…' : 'Cambiar foto'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Vehicle Title and Status */}
        <View style={styles.titleSection}>
          <Text style={styles.vehicleTitle}>
            {vehicle.make} {vehicle.model} {vehicle.year}
          </Text>
          <View style={[styles.statusChip, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>{statusLabel}</Text>
          </View>
        </View>

        {/* Basic Info */}
        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Placas</Text>
            {isEditingVehicle ? (
              <TextInput
                style={[styles.expenseInput, { minWidth: 160 }]}
                value={vehicleForm.plates}
                onChangeText={(t) => setVehicleForm((p) => ({ ...p, plates: t }))}
                placeholder="Placas"
                placeholderTextColor="#98a2b3"
              />
            ) : (
              <Text style={styles.infoValue}>{vehicle.plates || '—'}</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Kilometraje</Text>
            {isEditingVehicle ? (
              <TextInput
                style={[styles.expenseInput, { minWidth: 160 }]}
                value={vehicleForm.mileage}
                onChangeText={(t) => setVehicleForm((p) => ({ ...p, mileage: t }))}
                placeholder="0"
                placeholderTextColor="#98a2b3"
                keyboardType="numeric"
              />
            ) : (
              <Text style={styles.infoValue}>
                {vehicle.mileage ? `${vehicle.mileage.toLocaleString()} km` : '—'}
              </Text>
            )}
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Precio de compra</Text>
            {isEditingVehicle ? (
              <TextInput
                style={[styles.expenseInput, { minWidth: 160 }]}
                value={vehicleForm.purchase_price}
                onChangeText={(t) => setVehicleForm((p) => ({ ...p, purchase_price: t }))}
                placeholder="0"
                placeholderTextColor="#98a2b3"
                keyboardType="numeric"
              />
            ) : (
              <Text style={styles.infoValue}>
                {vehicle.purchase_price ? currency(vehicle.purchase_price) : '—'}
              </Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.addedByLabel}>Añadido por</Text>
            <Text style={styles.addedByValue}>
              {addedByUser?.full_name || (vehicle?.added_by ? `${String(vehicle.added_by).slice(0, 8)}…` : '—')}
            </Text>
          </View>
        </View>

        {/* Technical Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información Técnica</Text>
          <View style={styles.techInfo}>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Número de Serie (VIN)</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.vin}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, vin: t }))}
                  placeholder="VIN"
                  placeholderTextColor="#98a2b3"
                />
              ) : (
                <Text style={styles.techValue}>{vehicle.vin || '—'}</Text>
              )}
            </View>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Número de Motor</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.engine_number}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, engine_number: t }))}
                  placeholder="Número de motor"
                  placeholderTextColor="#98a2b3"
                />
              ) : (
                <Text style={styles.techValue}>{vehicle.engine_number || '—'}</Text>
              )}
            </View>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Propietario</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.owner_name}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, owner_name: t }))}
                  placeholder="Propietario"
                  placeholderTextColor="#98a2b3"
                />
              ) : (
                <Text style={styles.techValue}>{vehicle.owner_name || '—'}</Text>
              )}
            </View>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Fecha de compra</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.purchase_date}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, purchase_date: t }))}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#98a2b3"
                />
              ) : (
                <Text style={styles.techValue}>
                  {vehicle.purchase_date ? new Date(vehicle.purchase_date).toLocaleDateString('es-MX') : '—'}
                </Text>
              )}
            </View>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Tipo de factura</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.invoice_type}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, invoice_type: t }))}
                  placeholder="Tipo de factura"
                  placeholderTextColor="#98a2b3"
                />
              ) : (
                <Text style={styles.techValue}>{vehicle.invoice_type || '—'}</Text>
              )}
            </View>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Adeudo (MXN)</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.adeudo_mxn}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, adeudo_mxn: t }))}
                  placeholder="0"
                  placeholderTextColor="#98a2b3"
                  keyboardType="numeric"
                />
              ) : (
                <Text style={styles.techValue}>{typeof vehicle.adeudo_mxn === 'number' ? currency(vehicle.adeudo_mxn) : '—'}</Text>
              )}
            </View>
            <View style={styles.techRow}>
              <Text style={styles.techLabel}>Número de propietarios</Text>
              {isEditingVehicle ? (
                <TextInput
                  style={styles.expenseInput}
                  value={vehicleForm.num_owners}
                  onChangeText={(t) => setVehicleForm((p) => ({ ...p, num_owners: t }))}
                  placeholder="0"
                  placeholderTextColor="#98a2b3"
                  keyboardType="numeric"
                />
              ) : (
                <Text style={styles.techValue}>{vehicle.num_owners || '—'}</Text>
              )}
            </View>

          </View>
        </View>

        {/* Expense Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumen de Gastos</Text>
          
          <View style={styles.expenseGrid}>
            <View style={styles.expenseCard}>
              <Text style={styles.expenseLabel}>Gastos del mes</Text>
              <Text style={styles.expenseAmount}>{currency(monthlyTotal)}</Text>
            </View>
            <View style={styles.expenseCard}>
              <Text style={styles.expenseLabel}>Total histórico</Text>
              <Text style={styles.expenseAmount}>{currency(totalExpenses)}</Text>
            </View>
          </View>


          <TouchableOpacity onPress={() => {
            setShowExpenseForm(!showExpenseForm);
          }} style={styles.addExpenseButton}>
            <Text style={styles.addExpenseText}>{showExpenseForm ? 'Cerrar' : 'Agregar Gasto'}</Text>
          </TouchableOpacity>

          {showExpenseForm && (
            <View style={styles.expenseForm}>
              <Text style={styles.recentTitle}>{editingExpense ? 'Editar Gasto' : 'Nuevo Gasto'}</Text>
              <View style={styles.expenseFormRow}>
                <Text style={styles.inputLabel}>Tipo de gasto</Text>
                <TextInput
                  style={styles.expenseInput}
                  value={expenseType}
                  onChangeText={setExpenseType}
                  placeholder="Ej. mantenimiento"
                  placeholderTextColor="#98a2b3"
                />
              </View>
              <View style={styles.expenseFormRow}>
                <Text style={styles.inputLabel}>Descripción</Text>
                <TextInput
                  style={styles.expenseInput}
                  value={expenseDescription}
                  onChangeText={setExpenseDescription}
                  placeholder="Descripción del gasto"
                  placeholderTextColor="#98a2b3"
                />
              </View>
              <View style={styles.expenseFormRow}>
                <Text style={styles.inputLabel}>Monto</Text>
                <TextInput
                  style={styles.expenseInput}
                  value={expenseAmount}
                  onChangeText={setExpenseAmount}
                  placeholder="0"
                  placeholderTextColor="#98a2b3"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.expenseFormRow}>
                <Text style={styles.inputLabel}>Fecha</Text>
                <TextInput
                  style={styles.expenseInput}
                  value={expenseDateInput}
                  onChangeText={setExpenseDateInput}
                  placeholder="YYYY-MM-DD (por defecto hoy)"
                  placeholderTextColor="#98a2b3"
                />
              </View>
              <View style={styles.expenseFormRow}>
                <Text style={styles.inputLabel}>Notas</Text>
                <TextInput
                  style={styles.expenseInput}
                  value={expenseNotes}
                  onChangeText={setExpenseNotes}
                  placeholder="Notas (opcional)"
                  placeholderTextColor="#98a2b3"
                />
              </View>
              <View style={styles.expenseFormButtons}>
                <TouchableOpacity style={styles.addExpenseButton} onPress={submitExpense} disabled={formLoading}>
                  <Text style={styles.addExpenseText}>{editingExpense ? 'Guardar cambios' : 'Agregar'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.addExpenseButton, { borderColor: '#dc2626' }]} onPress={resetExpenseForm}>
                  <Text style={[styles.addExpenseText, { color: '#dc2626' }]}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {expenses.length > 0 && (
            <>
              <Text style={styles.recentTitle}>Todos los Gastos</Text>
              {expenses.map((expense) => (
                <View key={expense.id} style={styles.expenseItem}>
                  <View style={styles.expenseInfo}>
                    <Text style={styles.expenseType}>{expense.expense_type || 'Gasto'}</Text>
                    <Text style={styles.expenseDate}>
                      {new Date(expense.expense_date).toLocaleDateString('es-MX')}
                    </Text>
                    <Text style={styles.expenseDescription}>
                      {expense.description || '—'}
                    </Text>
                    <Text style={styles.expenseNotes}>
                      Notas: {expense.notes || '—'}
                    </Text>
                    <Text style={styles.expenseAddedBy}>
                      Añadido por: {expenseUsersMap?.[expense.added_by] || (expense.added_by ? `${String(expense.added_by).slice(0, 8)}…` : '—')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.expenseItemAmount}>{currency(expense.amount)}</Text>
                    <View style={styles.expenseActions}>
                      <TouchableOpacity onPress={() => openEditExpenseForm(expense)}>
                        <Text style={styles.expenseActionButton}>Editar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteExpense(expense.id)}>
                        <Text style={[styles.expenseActionButton, { color: '#dc2626' }]}>Eliminar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </>
          )}
        </View>

        {/* Notes Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notas</Text>
          {isEditingVehicle ? (
            <TextInput
              style={[styles.notesText, styles.expenseInput, { minHeight: 80 }]}
              multiline
              value={vehicleForm.notes}
              onChangeText={(t) => setVehicleForm((p) => ({ ...p, notes: t }))}
              placeholder="Notas del vehículo"
              placeholderTextColor="#98a2b3"
            />
          ) : (
            <Text style={styles.notesText}>
              {vehicle.notes || 'Vehículo en excelente estado, mantenimiento al día'}
            </Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.sellButton} onPress={handleSellVehicle}>
            <FontAwesome5 name="handshake" size={16} color="#ffffff" />
            <Text style={styles.sellButtonText}>Vender Vehículo</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.deleteButton} onPress={openDeleteVehicleModal}>
            <Text style={styles.deleteButtonText}>Eliminar Vehículo</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {showDeleteVehicleModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Eliminar Vehículo</Text>
            <Text style={styles.modalText}>Si borras el vehículo, todos sus datos y gastos se perderán y serán irrecuperables.</Text>
            <View style={styles.checkboxRow}>
              <TouchableOpacity onPress={() => setDeleteVehicleConfirmChecked(!deleteVehicleConfirmChecked)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name={deleteVehicleConfirmChecked ? 'checkbox' : 'square-outline'} size={20} color={deleteVehicleConfirmChecked ? '#00d19d' : '#98a2b3'} />
                <Text style={styles.checkboxText}>Acepto y deseo eliminar definitivamente</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={cancelDeleteVehicle} style={styles.modalButton}>
                <Text style={styles.addExpenseText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDeleteVehicle} style={[styles.modalButton, { borderColor: deleteVehicleConfirmChecked ? '#dc2626' : '#24282c' }]} disabled={!deleteVehicleConfirmChecked || deleteVehicleLoading}>
                <Text style={[styles.addExpenseText, { color: deleteVehicleConfirmChecked ? '#dc2626' : '#98a2b3' }]}>{deleteVehicleLoading ? 'Eliminando…' : 'Eliminar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {showDeleteExpenseModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Eliminar Gasto</Text>
            <Text style={styles.modalText}>Esta acción eliminará el gasto y sus datos; no se puede deshacer.</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={cancelDeleteExpense} style={styles.modalButton}>
                <Text style={styles.addExpenseText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDeleteExpense} style={[styles.modalButton, { borderColor: '#dc2626' }]} disabled={deleteExpenseLoading}>
                <Text style={[styles.addExpenseText, { color: '#dc2626' }]}>{deleteExpenseLoading ? 'Eliminando…' : 'Eliminar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { 
    flex: 1, 
    backgroundColor: '#0f1113' 
  },
  container: { 
    flex: 1, 
    backgroundColor: '#0f1113' 
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f1113'
  },
  loadingText: {
    color: '#00d19d',
    marginTop: 12,
    fontSize: 16
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f1113',
    padding: 20
  },
  errorText: {
    color: '#ffffff',
    fontSize: 18,
    marginBottom: 20,
    textAlign: 'center'
  },
  backButton: {
    backgroundColor: '#00d19d',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8
  },
  backButtonText: {
    color: '#0f1113',
    fontWeight: '600'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#0f1113',
    borderBottomWidth: 1,
    borderBottomColor: '#15181b'
  },
  backIcon: {
    padding: 4
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16
  },
  editButton: {
    backgroundColor: '#00d19d',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6
  },
  editButtonText: {
    color: '#0f1113',
    fontWeight: '600',
    fontSize: 14
  },
  imageContainer: {
    height: 200,
    backgroundColor: '#15181b',
    margin: 16,
    borderRadius: 12,
    overflow: 'hidden'
  },
  vehicleImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover'
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 16
  },
  vehicleTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
    flex: 1
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginLeft: 12
  },
  statusText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 12
  },
  infoSection: {
    backgroundColor: '#15181b',
    margin: 16,
    borderRadius: 12,
    padding: 16
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1c1f22'
  },
  infoLabel: {
    color: '#98a2b3',
    fontSize: 14
  },
  infoValue: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500'
  },
  addedByLabel: {
    color: '#4a4a4a',
    fontSize: 14
  },
  addedByValue: {
    color: '#4a4a4a',
    fontSize: 14,
    fontWeight: '500'
  },
  section: {
    margin: 16,
    marginTop: 0
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12
  },
  techInfo: {
    backgroundColor: '#15181b',
    borderRadius: 12,
    padding: 16
  },
  techRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1c1f22'
  },
  techLabel: {
    color: '#98a2b3',
    fontSize: 14,
    marginBottom: 4
  },
  techValue: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500'
  },
  expenseGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16
  },
  expenseCard: {
    flex: 1,
    backgroundColor: '#15181b',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center'
  },
  expenseLabel: {
    color: '#98a2b3',
    fontSize: 12,
    marginBottom: 4,
    textAlign: 'center'
  },
  expenseAmount: {
    color: '#00d19d',
    fontSize: 18,
    fontWeight: '700'
  },
  recentTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 8
  },
  expenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#15181b',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8
  },
  expenseInfo: {
    flex: 1
  },
  expenseType: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500'
  },
  expenseDate: {
    color: '#98a2b3',
    fontSize: 12,
    marginTop: 2
  },
  expenseAddedBy: {
    color: '#4a4a4a',
    fontSize: 12,
    marginTop: 2
  },
  expenseItemAmount: {
    color: '#00d19d',
    fontSize: 14,
    fontWeight: '600'
  },
  addExpenseButton: {
    backgroundColor: '#1c1f22',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#00d19d',
    borderStyle: 'dashed'
  },
  addExpenseText: {
    color: '#00d19d',
    fontWeight: '600'
  },
  notesText: {
    color: '#98a2b3',
    fontSize: 14,
    lineHeight: 20,
    backgroundColor: '#15181b',
    borderRadius: 8,
    padding: 12
  },
  actionButtons: {
    margin: 16,
    gap: 12
  },
  sellButton: {
    backgroundColor: '#00d19d',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  sellButtonText: {
    color: '#0f1113',
    fontSize: 16,
    fontWeight: '700'
  },
  deleteButton: {
    backgroundColor: '#dc2626',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center'
  },
  deleteButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700'
  },
  expenseForm: {
    backgroundColor: '#15181b',
    borderRadius: 12,
    padding: 16,
    marginTop: 12
  },
  expenseFormRow: {
    marginBottom: 12
  },
  inputLabel: {
    color: '#98a2b3',
    fontSize: 12,
    marginBottom: 6
  },
  expenseInput: {
    backgroundColor: '#1c1f22',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#24282c'
  },
  expenseFormButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8
  },
  expenseDescription: {
    color: '#cbd5e1',
    fontSize: 12,
    marginTop: 2
  },
  expenseNotes: {
    color: '#98a2b3',
    fontSize: 12,
    marginTop: 2
  },
  expenseActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8
  },
  expenseActionButton: {
    color: '#00d19d',
    fontWeight: '600'
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999
  },
  modalCard: {
    width: '92%',
    maxWidth: 520,
    backgroundColor: '#15181b',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#24282c'
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12
  },
  modalText: {
    color: '#e5e7eb',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 12
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12
  },
  modalButton: {
    backgroundColor: '#1c1f22',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#00d19d'
  },
  checkboxRow: {
    marginTop: 8,
    marginBottom: 8
  },
  checkboxText: {
    color: '#e5e7eb',
    fontSize: 14
  },
  changePhotoButton: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: '#24282c',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  changePhotoText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600'
  }
});