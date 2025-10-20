import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert, Image, Platform, TextInput, ActivityIndicator, KeyboardAvoidingView } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../supabase';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUser } from '../../hooks/useUser';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { MaterialIcons, FontAwesome5, Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';

const currency = (n) =>
  typeof n === 'number'
    ? n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })
    : '';

const fallback = 'https://images.unsplash.com/photo-1549924231-f129b911e442?q=80&w=800&auto=format&fit=crop';

export default function Vehicles() {
  const router = useRouter();
  const { user } = useUser();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [picture, setPicture] = useState(null);
  const [vehiclePhoto, setVehiclePhoto] = useState(null);
  
  // Form fields
  const [vin, setVin] = useState('');
  const [plates, setPlates] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [engineNumber, setEngineNumber] = useState('');
  const [model, setModel] = useState('');
  const [make, setMake] = useState('');
  const [year, setYear] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [invoiceType, setInvoiceType] = useState('');
  const [numOwners, setNumOwners] = useState('');
  const [mileage, setMileage] = useState('');
  const [notes, setNotes] = useState('');

  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('vehicles')
      .select('id, make, model, year, plates, purchase_price, status, photos')
      .order('created_at', { ascending: false })
      .limit(100);
    setLoading(false);
    if (error) {
      console.error(error);
      return;
    }
    setVehicles(data ?? []);
  }, []);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchVehicles();
    setRefreshing(false);
  }, [fetchVehicles]);

  // OCR helper function
  const extraerCampo = (text, campo) => {
    const regex = new RegExp(`${campo}\\s*:?\\s*(.*)`, 'i');
    const match = text.match(regex);
    let value = "";
    if (match && match[1]) {
      value = match[1].trim();
    } else {
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toUpperCase().includes(campo.toUpperCase())) {
          if (i + 1 < lines.length) {
            value = lines[i + 1].trim();
          }
          break;
        }
      }
    }
    return value || null;
  };

  // Image picker function
  const pickImage = async () => {
    try {
      // Web: abrir directamente galería (Alert con opciones no es interactivo en web)
      if (Platform.OS === 'web') {
        const { status: galleryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (galleryStatus !== 'granted') {
          Alert.alert('Permisos requeridos', 'Se requieren permisos para acceder a la galería');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
        if (!result.canceled) {
          setPicture(result.assets[0].uri);
          obtenerTexto(result.assets[0].uri);
        }
        return;
      }

      // Nativo: permitir escoger entre cámara o galería
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: galleryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (cameraStatus !== 'granted' || galleryStatus !== 'granted') {
        Alert.alert('Permisos requeridos', 'Se requieren permisos para acceder a la cámara y la galería');
        return;
      }

      const options = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      };

      const result = await new Promise((resolve) => {
        Alert.alert(
          'Seleccionar imagen',
          'Elige una opción',
          [
            {
              text: 'Cámara',
              onPress: async () => {
                const cameraResult = await ImagePicker.launchCameraAsync(options);
                resolve(cameraResult);
              },
            },
            {
              text: 'Galería',
              onPress: async () => {
                const galleryResult = await ImagePicker.launchImageLibraryAsync(options);
                resolve(galleryResult);
              },
            },
            {
              text: 'Cancelar',
              onPress: () => resolve({ canceled: true }),
              style: 'cancel',
            },
          ],
          { cancelable: true }
        );
      });

      if (!result.canceled) {
        setPicture(result.assets[0].uri);
        obtenerTexto(result.assets[0].uri);
      }
    } catch (error) {
      console.log('Error al seleccionar la imagen: ', error);
      Alert.alert('Error', 'Error al seleccionar la imagen');
    }
  };

  // Vehicle photo picker function
  const pickVehiclePhoto = async () => {
    try {
      // Web: usar galería directamente
      if (Platform.OS === 'web') {
        const { status: galleryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (galleryStatus !== 'granted') {
          Alert.alert('Permisos requeridos', 'Se requieren permisos para acceder a la galería');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
        });
        if (!result.canceled) {
          setVehiclePhoto(result.assets[0].uri);
        }
        return;
      }

      // Nativo: permitir escoger entre cámara o galería
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: galleryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (cameraStatus !== 'granted' || galleryStatus !== 'granted') {
        Alert.alert('Permisos requeridos', 'Se requieren permisos para acceder a la cámara y la galería');
        return;
      }

      const options = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      };

      const result = await new Promise((resolve) => {
        Alert.alert(
          'Foto del vehículo',
          'Elige una opción',
          [
            {
              text: 'Cámara',
              onPress: async () => {
                const cameraResult = await ImagePicker.launchCameraAsync(options);
                resolve(cameraResult);
              },
            },
            {
              text: 'Galería',
              onPress: async () => {
                const galleryResult = await ImagePicker.launchImageLibraryAsync(options);
                resolve(galleryResult);
              },
            },
            { text: 'Cancelar', onPress: () => resolve({ canceled: true }), style: 'cancel' },
          ],
          { cancelable: true }
        );
      });

      if (!result.canceled) {
        setVehiclePhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.log('Error al seleccionar la foto del vehículo: ', error);
      Alert.alert('Error', 'Error al seleccionar la foto del vehículo');
    }
  };

  // OCR text extraction function
  const obtenerTexto = async (uri) => {
    try {
      setFormLoading(true);
      const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_VISION_API_KEY;
      if (!API_KEY) {
        Alert.alert('Configuración faltante', 'EXPO_PUBLIC_GOOGLE_VISION_API_KEY no está definida en .env');
        setFormLoading(false);
        return;
      }
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      const url = `https://vision.googleapis.com/v1/images:annotate?key=${API_KEY}`;
      const payload = {
        requests: [
          {
            image: { content: base64 },
            features: [{ type: 'TEXT_DETECTION', maxResults: 10 }],
          },
        ],
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        console.error('Error OCR:', response.status, await response.text());
        Alert.alert('Error OCR', 'No se pudo procesar la imagen');
        setFormLoading(false);
        return;
      }
      const result = await response.json();
      const rawText = result?.responses?.[0]?.fullTextAnnotation?.text || '';
      
      // Auto-fill form fields
      setOwnerName(extraerCampo(rawText, 'PROPIETARIO') || '');
      setVin(extraerCampo(rawText, 'NIV') || '');
      setEngineNumber(extraerCampo(rawText, 'MOTOR') || '');
      setPlates(extraerCampo(rawText, 'PLACAS') || '');
      
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Ocurrió un error al extraer el texto');
    } finally {
      setFormLoading(false);
    }
  };

  const onAddVehicle = () => {
    setShowAddForm(!showAddForm);
    if (!showAddForm) {
      // Reset form when opening
      setVin('');
      setPlates('');
      setOwnerName('');
      setEngineNumber('');
      setModel('');
      setMake('');
      setYear('');
      setPurchasePrice('');
      setPurchaseDate('');
      setInvoiceType('');
      setPicture(null);
      setVehiclePhoto(null);
      setNumOwners('');
      setMileage('');
      setNotes('');
    }
  };

  // Form submission function
  const submitAddVehicle = async () => {
    if (!user) {
      Alert.alert('Error', 'Usuario no autenticado');
      return;
    }

    // Validation
    const hasModelMakeYear = model || make || year;
    if (hasModelMakeYear && (!model || !make)) {
      Alert.alert('Validación', 'Si especificas modelo, marca o año, debes completar al menos modelo y marca');
      return;
    }

    if (year && (isNaN(year) || parseInt(year) < 1900 || parseInt(year) > new Date().getFullYear() + 1)) {
      Alert.alert('Validación', 'El año debe ser un número válido');
      return;
    }

    if (purchasePrice && (isNaN(purchasePrice) || parseFloat(purchasePrice) < 0)) {
      Alert.alert('Validación', 'El precio de compra debe ser un número válido mayor o igual a 0');
      return;
    }

    if (purchaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
      Alert.alert('Validación', 'La fecha de compra debe tener el formato YYYY-MM-DD');
      return;
    }

    try {
      setFormLoading(true);

      // 1) Subir foto del vehículo si existe
      let uploadedPhotoUrl = null;
      try {
        if (vehiclePhoto) {
          const base64Photo = await FileSystem.readAsStringAsync(vehiclePhoto, { encoding: FileSystem.EncodingType.Base64 });
          const filename = `${user.id}/${Date.now()}.jpg`;
          const { data: storageData, error: storageError } = await supabase.storage
            .from('vehicle-photos')
            .upload(filename, decode(base64Photo), {
              contentType: 'image/jpeg',
              cacheControl: '3600',
              upsert: true,
            });
          if (storageError) {
            console.error('Error subiendo foto:', storageError);
          } else if (storageData?.path) {
            const { data: publicUrlData } = supabase.storage
              .from('vehicle-photos')
              .getPublicUrl(storageData.path);
            uploadedPhotoUrl = publicUrlData?.publicUrl || null;
          }
        }
      } catch (uploadErr) {
        console.error('Fallo de subida de foto:', uploadErr);
      }
      
      const vehicleData = {
        vin: vin || null,
        plates: plates || null,
        owner_name: ownerName || null,
        engine_number: engineNumber || null,
        model: model || null,
        make: make || null,
        year: year ? parseInt(year) : null,
        purchase_price: purchasePrice ? parseFloat(purchasePrice) : null,
        purchase_date: purchaseDate || `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}-${String(new Date().getDate()).padStart(2,'0')}`,
        invoice_type: invoiceType || null,
        num_owners: numOwners ? parseInt(numOwners) : null,
        mileage: mileage ? parseInt(mileage) : null,
        notes: notes || null,
        status: 'activo',
        added_by: user.id,
        photos: uploadedPhotoUrl ? [uploadedPhotoUrl] : null,
      };

      const { data, error } = await supabase
        .from('vehicles')
        .insert([vehicleData])
        .select();

      if (error) {
        console.error('Error inserting vehicle:', error);
        Alert.alert('Error', 'No se pudo guardar el vehículo');
        return;
      }

      const inserted = Array.isArray(data) && data.length ? data[0] : null;

      // 2) Consultar adeudo y actualizar columna adeudo_mxn
      const parseAdeudo = (str) => {
        if (!str) return null;
        const cleaned = String(str).replace(/[^0-9.,]/g, '');
        const normalized = cleaned.includes('.') && cleaned.includes(',')
          ? cleaned.replace(/,/g, '')
          : cleaned.replace(/,/g, '.');
        const num = parseFloat(normalized);
        return isNaN(num) ? null : num;
      };

      const payload = {
        placa: plates || '',
        niv: vin || '',
        propietario: ownerName || '',
        motor: engineNumber || '',
      };

      const endpoints = [
        'https://adeudo-scraper-twduq.fly.dev/adeudos'
      ];

      const fetchAdeudo = async () => {
        for (const url of endpoints) {
          try {
            const r = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            if (!r.ok) {
              console.warn('Adeudo API no OK:', url, r.status);
              continue;
            }
            const json = await r.json();
            const totalStr = (
              (json && json.data && json.data[0] && json.data[0].total) ??
              (json && json.data && json.data.total) ??
              (json && json.total) ??
              (Array.isArray(json) && json[0] && json[0].total)
            ) ?? '';
            const placaStr = (
              (json && json.data && json.data[0] && json.data[0].placa) ??
              (json && json.placa) ??
              (Array.isArray(json) && json[0] && json[0].placa)
            ) ?? '';
            return { totalStr, placaStr };
          } catch (err) {
            console.warn('Fallo fetch Adeudo API:', url, err?.message || err);
            continue;
          }
        }
        return null;
      };

      const adeudoRes = await fetchAdeudo();
      if (adeudoRes?.totalStr) {
        const adeudoNum = parseAdeudo(adeudoRes.totalStr);
        if (inserted?.id && adeudoNum != null) {
          const { error: updErr } = await supabase
            .from('vehicles')
            .update({ adeudo_mxn: adeudoNum })
            .eq('id', inserted.id);
          if (updErr) console.error('Error actualizando adeudo_mxn:', updErr);
        }
      } else {
        if (Platform.OS === 'web') {
          console.log('Adeudo no consultado automáticamente (posible CORS en web).');
        } else {
          console.log('Adeudo no consultado.');
        }
      }

      if (vehiclePhoto && !uploadedPhotoUrl) {
        Alert.alert('Aviso', 'El vehículo se guardó, pero la foto no pudo subirse.');
      }

      Alert.alert('Éxito', 'Vehículo agregado correctamente');
      setShowAddForm(false);
      await fetchVehicles(); // Refresh the list
      
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Ocurrió un error al guardar el vehículo');
    } finally {
      setFormLoading(false);
    }
  };

  const renderItem = ({ item }) => {
    const firstPhoto = Array.isArray(item.photos) && item.photos.length ? item.photos[0] : fallback;
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => router.push({ pathname: '/vehicleView', params: { id: String(item.id) } })}
      >
        <View style={styles.card}>
          <View style={styles.row}>
            <Image source={{ uri: firstPhoto }} style={styles.thumb} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.make} {item.model} {item.year ?? ''}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {item.plates ?? '—'}
              </Text>
              {!!item.purchase_price && (
                <Text style={styles.price}>{currency(item.purchase_price)}</Text>
              )}
            </View>
            <Text style={styles.chevron}>{'›'}</Text>
          </View>
          {item.status ? (
            <View style={[styles.chip, chipBg(item.status)]}>
              <Text style={styles.chipText}>{labelStatus(item.status)}</Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <ScrollView
          style={styles.container}
          stickyHeaderIndices={[0]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00d19d" />}
        >
          <View style={styles.headerRow}>
            <Text style={styles.screenTitle}>Vehículos</Text>
            <TouchableOpacity style={styles.addButton} onPress={onAddVehicle} activeOpacity={0.8}>
              <Text style={styles.addButtonText}>
                {showAddForm ? '✕ Cancelar' : '+ Añadir vehículo'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Add Vehicle Form */}
          {showAddForm && (
            <View style={styles.formContainer}>
              <Text style={styles.formTitle}>Agregar Vehículo</Text>
              
              {/* OCR Image Picker */}
              <View style={styles.imageSection}>
                <TouchableOpacity onPress={pickImage} activeOpacity={0.85} style={styles.imagePickBox}>
                  {picture ? (
                    <Image source={{ uri: picture }} style={styles.imagePreview} />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <MaterialIcons name="add-a-photo" size={48} color="#00d19d" />
                      <Text style={styles.imagePlaceholderText}>Tarjeta de circulación</Text>
                      <Text style={styles.imagePlaceholderSubtext}>Toca para autocompletar</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Aviso OCR */}
              <Text style={styles.ocrDisclaimer}>
                El reconocimiento de texto en imágenes para el autorrellenado no es 100% seguro; verifique la información antes de guardar el registro. Documentos soportados: tarjeta de circulación.
              </Text>

              {formLoading && (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="#00d19d" />
                  <Text style={styles.loadingText}>Procesando imagen...</Text>
                </View>
              )}

              {/* Vehicle Photo Picker */}
              <View style={styles.imageSection}>
                <TouchableOpacity onPress={pickVehiclePhoto} activeOpacity={0.85} style={styles.imagePickBox}>
                  {vehiclePhoto ? (
                    <Image source={{ uri: vehiclePhoto }} style={styles.imagePreview} />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <MaterialIcons name="directions-car" size={48} color="#00d19d" />
                      <Text style={styles.imagePlaceholderText}>Foto del vehículo</Text>
                      <Text style={styles.imagePlaceholderSubtext}>Toca para seleccionar</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Form Fields */}
              <View style={styles.fieldsContainer}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>VIN/NIV</Text>
                  <View style={styles.inputContainer}>
                    <FontAwesome5 name="barcode" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={vin}
                      onChangeText={setVin}
                      placeholder="NIV"
                      placeholderTextColor="#98a2b3"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Placas</Text>
                  <View style={styles.inputContainer}>
                    <FontAwesome5 name="car" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={plates}
                      onChangeText={setPlates}
                      placeholder="Número de placas"
                      placeholderTextColor="#98a2b3"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Propietario</Text>
                  <View style={styles.inputContainer}>
                    <FontAwesome5 name="user-alt" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={ownerName}
                      onChangeText={setOwnerName}
                      placeholder="Nombre del propietario"
                      placeholderTextColor="#98a2b3"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Número de Motor</Text>
                  <View style={styles.inputContainer}>
                    <MaterialIcons name="settings" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={engineNumber}
                      onChangeText={setEngineNumber}
                      placeholder="Número de motor"
                      placeholderTextColor="#98a2b3"
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                    <Text style={styles.inputLabel}>Marca *</Text>
                    <View style={styles.inputContainer}>
                      <MaterialIcons name="directions-car" size={16} color="#cbd5e1" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={make}
                        onChangeText={setMake}
                        placeholder="Marca"
                        placeholderTextColor="#98a2b3"
                      />
                    </View>
                  </View>

                  <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                    <Text style={styles.inputLabel}>Modelo *</Text>
                    <View style={styles.inputContainer}>
                      <MaterialIcons name="model-training" size={16} color="#cbd5e1" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={model}
                        onChangeText={setModel}
                        placeholder="Modelo"
                        placeholderTextColor="#98a2b3"
                      />
                    </View>
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                    <Text style={styles.inputLabel}>Año</Text>
                    <View style={styles.inputContainer}>
                      <MaterialIcons name="calendar-today" size={16} color="#cbd5e1" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={year}
                        onChangeText={setYear}
                        placeholder="2024"
                        placeholderTextColor="#98a2b3"
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                    <Text style={styles.inputLabel}>Precio de Compra</Text>
                    <View style={styles.inputContainer}>
                      <MaterialIcons name="attach-money" size={16} color="#cbd5e1" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={purchasePrice}
                        onChangeText={setPurchasePrice}
                        placeholder="0.00"
                        placeholderTextColor="#98a2b3"
                        keyboardType="numeric"
                      />
                    </View>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Fecha de Compra</Text>
                  <View style={styles.inputContainer}>
                    <MaterialIcons name="event" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={purchaseDate}
                      onChangeText={setPurchaseDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#98a2b3"
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}> 
                    <Text style={styles.inputLabel}>Número de Propietarios</Text>
                    <View style={styles.inputContainer}>
                      <MaterialIcons name="people" size={16} color="#cbd5e1" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={numOwners}
                        onChangeText={setNumOwners}
                        placeholder="0"
                        placeholderTextColor="#98a2b3"
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}> 
                    <Text style={styles.inputLabel}>Kilometraje</Text>
                    <View style={styles.inputContainer}>
                      <MaterialIcons name="speed" size={16} color="#cbd5e1" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={mileage}
                        onChangeText={setMileage}
                        placeholder="0"
                        placeholderTextColor="#98a2b3"
                        keyboardType="numeric"
                      />
                    </View>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Tipo de Factura</Text>
                  <View style={styles.inputContainer}>
                    <MaterialIcons name="receipt" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={invoiceType}
                      onChangeText={setInvoiceType}
                      placeholder="Tipo de factura"
                      placeholderTextColor="#98a2b3"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Notas</Text>
                  <View style={[styles.inputContainer, { minHeight: 100, alignItems: 'flex-start', paddingVertical: 8 }]}>
                    <MaterialIcons name="notes" size={16} color="#cbd5e1" style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Notas del vehículo"
                      placeholderTextColor="#98a2b3"
                      multiline
                    />
                  </View>
                </View>

                <Text style={styles.helpText}>
                  * Si especificas marca, modelo o año, debes completar al menos marca y modelo
                </Text>

                <TouchableOpacity 
                  style={[styles.submitButton, formLoading && styles.submitButtonDisabled]} 
                  onPress={submitAddVehicle}
                  disabled={formLoading}
                  activeOpacity={0.8}
                >
                  {formLoading ? (
                    <ActivityIndicator size="small" color="#0f1113" />
                  ) : (
                    <Text style={styles.submitButtonText}>Guardar vehículo</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={{ padding: 16, paddingBottom: 40 }}>
            {vehicles.length ? (
              vehicles.map((item) => (
                <View key={String(item.id)}>{renderItem({ item })}</View>
              ))
            ) : (
              !loading && (
                <View style={{ padding: 32, alignItems: 'center' }}>
                  <Text style={{ color: '#98a2b3' }}>Aún no has agregado vehículos.</Text>
                </View>
              )
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const labelStatus = (s) => (s === 'vendido' ? 'Vendido' : s === 'apartado' ? 'Apartado' : 'Activo');

const chipBg = (s) => {
  if (s === 'vendido') return { backgroundColor: '#3b3b3b' };
  if (s === 'apartado') return { backgroundColor: '#a97a00' };
  return { backgroundColor: '#0b6b4f' };
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1113' },
  container: { flex: 1, backgroundColor: '#0f1113' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 22 : 14, paddingBottom: 14, backgroundColor: '#0f1113', borderBottomWidth: 1, borderBottomColor: '#15181b' },
  screenTitle: { color: 'white', fontSize: 20, fontWeight: '600' },
  addButton: { backgroundColor: '#00d19d', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
  addButtonText: { color: '#0f1113', fontWeight: '700' },
  card: { backgroundColor: '#15181b', borderRadius: 16, marginBottom: 12, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 96, height: 72, borderRadius: 12, marginRight: 12, backgroundColor: '#1c1f22' },
  title: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  meta: { color: '#a0a0a0', marginTop: 4 },
  price: { color: '#3bd17f', fontWeight: '700', marginTop: 6 },
  chevron: { color: '#98a2b3', fontSize: 24, marginLeft: 8 },
  chip: { marginTop: 8, alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { color: 'white', fontWeight: '600', fontSize: 12 },
  
  // Form styles
  formContainer: { backgroundColor: '#15181b', margin: 16, borderRadius: 16, padding: 16 },
  formTitle: { color: '#ffffff', fontSize: 18, fontWeight: '600', marginBottom: 16, textAlign: 'center' },
  
  // Image picker styles
  imageSection: { alignItems: 'center', marginBottom: 16 },
  imagePickBox: { width: 200, height: 120, borderRadius: 12, backgroundColor: '#1c1f22', borderWidth: 2, borderColor: '#00d19d', borderStyle: 'dashed', overflow: 'hidden' },
  imagePreview: { width: '100%', height: '100%', borderRadius: 10 },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  imagePlaceholderText: { color: '#ffffff', fontSize: 14, fontWeight: '600', marginTop: 8 },
  imagePlaceholderSubtext: { color: '#98a2b3', fontSize: 12, marginTop: 4 },
  
  // Loading styles
  loadingContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  loadingText: { color: '#00d19d', marginLeft: 8, fontSize: 14 },
  
  // Form fields styles
  fieldsContainer: { gap: 16 },
  inputGroup: { gap: 6 },
  inputLabel: { color: '#ffffff', fontSize: 14, fontWeight: '600', marginLeft: 4 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1c1f22', borderRadius: 12, paddingHorizontal: 12, height: 48, borderWidth: 1, borderColor: '#2a2d31' },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, color: '#ffffff', fontSize: 16 },
  
  // Help text
  helpText: { color: '#98a2b3', fontSize: 12, fontStyle: 'italic', textAlign: 'center', marginTop: 8 },
  
  // Submit button
  submitButton: { backgroundColor: '#00d19d', borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  submitButtonDisabled: { backgroundColor: '#4a5568' },
  submitButtonText: { color: '#0f1113', fontSize: 16, fontWeight: '700' },
  
  // Aviso OCR
  ocrDisclaimer: { color: '#8b949e', fontSize: 12, textAlign: 'center', marginTop: 8 },
});