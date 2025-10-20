import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, TextInput, ActivityIndicator, Alert, Platform, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons, MaterialIcons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useLocalSearchParams } from 'expo-router';

const REPUVE_URL = 'https://www2.repuve.gob.mx:8443/ciudadania/';

const DesgloseConceptos = ({ conceptos = [], placa, adeudo }) => (
  <View style={{ paddingHorizontal: 16 }}>
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FontAwesome5 name="car" size={18} color="#00d19d" />
        <Text style={[styles.bodyText, { marginLeft: 8 }]}>Vehículo con placa: {placa || '—'}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <MaterialIcons name="attach-money" size={18} color="#00d19d" />
        <Text style={[styles.bodyText, { marginLeft: 8 }]}>Adeudo total: {adeudo || '—'}</Text>
      </View>
    </View>

    <Text style={styles.sectionTitle}>Desglose de conceptos</Text>
    {conceptos?.length ? (
      conceptos.map((item, idx) => (
        <View key={idx} style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <MaterialCommunityIcons name="file-document-outline" size={18} color="#00d19d" />
            <Text style={[styles.subTitle, { marginLeft: 8 }]} selectable>{item.tipo}</Text>
          </View>
          {Array.isArray(item.items) && item.items.map((sub, j) => (
            <View key={j} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={styles.muted} selectable>{sub.descripcion}</Text>
              <Text style={styles.muted} selectable>{sub.monto}</Text>
            </View>
          ))}
          <View style={{ borderTopWidth: 1, borderTopColor: '#2b2f33', marginTop: 8, paddingTop: 8 }}>
            <Text style={[styles.bodyText, { textAlign: 'right', color: '#00d19d' }]} selectable>
              Total: {item.montoTotal}
            </Text>
          </View>
        </View>
      ))
    ) : (
      <View style={{ padding: 24, alignItems: 'center' }}>
        <Text style={styles.muted}>Sin conceptos para mostrar.</Text>
      </View>
    )}
  </View>
);

export default function Consultas() {
  const params = useLocalSearchParams();
  const [activeTab, setActiveTab] = useState('ocr'); // ocr | resultados | repuve

  // Establecer pestaña inicial desde query param ?view=
  useEffect(() => {
    const viewParam = Array.isArray(params.view) ? params.view[0] : params.view;
    if (viewParam === 'repuve' || viewParam === 'ocr' || viewParam === 'resultados') {
      setActiveTab(viewParam);
    }
  }, [params])

  const [propietario, setPropietario] = useState('');
  const [niv, setNiv] = useState('');
  const [motor, setMotor] = useState('');
  const [placa, setPlaca] = useState('');
  const [picture, setPicture] = useState(null);
  const [loading, setLoading] = useState(false);

  const [adeudo, setAdeudo] = useState('');
  const [conceptos, setConceptos] = useState([]);

  const extraerCampo = (text, campo) => {
    const regex = new RegExp(`${campo}\\s*:?\\s*(.*)`, 'i');
    const match = text.match(regex);
    let value = '';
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

  const pickImage = async () => {
    try {
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: galleryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (cameraStatus !== 'granted' || galleryStatus !== 'granted') {
        Alert.alert('Permisos', 'Se requieren permisos de cámara y galería');
        return;
      }

      const options = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      };

      Alert.alert('Seleccionar imagen', 'Elige una opción', [
        {
          text: 'Cámara',
          onPress: async () => {
            const cameraResult = await ImagePicker.launchCameraAsync(options);
            if (!cameraResult?.canceled) {
              setPicture(cameraResult.assets[0].uri);
              obtenerTexto(cameraResult.assets[0].uri);
            }
          },
        },
        {
          text: 'Galería',
          onPress: async () => {
            const galleryResult = await ImagePicker.launchImageLibraryAsync(options);
            if (!galleryResult?.canceled) {
              setPicture(galleryResult.assets[0].uri);
              obtenerTexto(galleryResult.assets[0].uri);
            }
          },
        },
        { text: 'Cancelar', style: 'cancel' },
      ]);
    } catch (err) {
      console.log('Error al seleccionar la imagen:', err);
    }
  };

  const obtenerTexto = async (uri) => {
    try {
      setLoading(true);
      const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_VISION_API_KEY;
      if (!API_KEY) {
        Alert.alert('Configuración faltante', 'EXPO_PUBLIC_GOOGLE_VISION_API_KEY no está definida en .env');
        setLoading(false);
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
        setLoading(false);
        return;
      }
      const result = await response.json();
      const rawText = result?.responses?.[0]?.fullTextAnnotation?.text || '';
      setPropietario(extraerCampo(rawText, 'PROPIETARIO') || '');
      setNiv(extraerCampo(rawText, 'NIV') || '');
      setMotor(extraerCampo(rawText, 'MOTOR') || '');
      setPlaca(extraerCampo(rawText, 'PLACAS') || '');
      setActiveTab('ocr');
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Ocurrió un error al extraer el texto');
    } finally {
      setLoading(false);
    }
  };

  const obtenerAdeudo = async () => {
    try {
      setLoading(true);
      const data = { placa, niv, propietario, motor };
      const response = await fetch('https://adeudo-scraper-twduq.fly.dev/adeudos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        const json = await response.json();
        setAdeudo(json?.data?.[0]?.total || '');
        setPlaca(json?.data?.[0]?.placa || placa);
        setConceptos(json?.data?.[0]?.conceptos || []);
        setActiveTab('resultados');
      } else {
        console.error('Error en la petición:', response.status);
        Alert.alert('Error', 'No se pudo obtener el adeudo');
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Ocurrió un error consultando el adeudo');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f1113' }}>
        <ActivityIndicator size="large" color="#00d19d" />
        <Text style={[styles.muted, { marginTop: 10 }]}>Cargando...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.container} stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>Adeudo</Text>
        </View>

        {/* Tabs internas */}
        <View style={styles.tabsRow}>
          <TouchableOpacity style={[styles.tabChip, activeTab === 'ocr' && styles.tabChipActive]} onPress={() => setActiveTab('ocr')}>
            <Text style={[styles.tabChipText, activeTab === 'ocr' && styles.tabChipTextActive]}>Adeudos</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabChip, activeTab === 'resultados' && styles.tabChipActive]} onPress={() => setActiveTab('resultados')}>
            <Text style={[styles.tabChipText, activeTab === 'resultados' && styles.tabChipTextActive]}>Resultados</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabChip, activeTab === 'repuve' && styles.tabChipActive]} onPress={() => setActiveTab('repuve')}>
            <Text style={[styles.tabChipText, activeTab === 'repuve' && styles.tabChipTextActive]}>Repuve</Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'ocr' && (
          <View style={{ paddingHorizontal: 16 }}>
            {/* Selector de imagen */}
            <View style={[styles.card, { alignItems: 'center' }]}>
              <TouchableOpacity onPress={pickImage} activeOpacity={0.85} style={styles.imagePickBox}>
                {picture ? (
                  <Image source={{ uri: picture }} style={styles.imagePreview} />
                ) : (
                  <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                    <MaterialIcons name="add-a-photo" size={48} color="#00d19d" />
                    <Text style={[styles.muted, { marginTop: 8 }]}>Seleccionar imagen</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Aviso OCR */}
            <Text style={styles.ocrDisclaimer}>
              El reconocimiento de texto en imágenes para el autorrellenado no es 100% seguro; verifique la información antes de guardar el registro. Documentos soportados: tarjeta de circulación.
            </Text>

            {/* Formulario */}
            <View style={[styles.card, { paddingTop: 12 }]}>
              <Text style={styles.subTitle}>Datos del vehículo</Text>
              <View style={{ height: 8 }} />
              <View style={styles.inputRow}>
                <FontAwesome5 name="user-alt" size={16} color="#cbd5e1" style={{ marginRight: 8 }} />
                <TextInput style={styles.input} placeholder="Nombre del propietario" placeholderTextColor="#98a2b3" value={propietario} onChangeText={setPropietario} />
              </View>
              <View style={styles.inputRow}>
                <MaterialCommunityIcons name="car-info" size={18} color="#cbd5e1" style={{ marginRight: 8 }} />
                <TextInput style={styles.input} placeholder="NIV" placeholderTextColor="#98a2b3" value={niv} onChangeText={setNiv} />
              </View>
              <View style={styles.inputRow}>
                <MaterialCommunityIcons name="engine" size={18} color="#cbd5e1" style={{ marginRight: 8 }} />
                <TextInput style={styles.input} placeholder="Número de motor" placeholderTextColor="#98a2b3" value={motor} onChangeText={setMotor} />
              </View>
              <View style={styles.inputRow}>
                <FontAwesome5 name="car" size={16} color="#cbd5e1" style={{ marginRight: 8 }} />
                <TextInput style={styles.input} placeholder="Placas" placeholderTextColor="#98a2b3" value={placa} onChangeText={setPlaca} />
              </View>

              <TouchableOpacity style={styles.primaryButton} onPress={obtenerAdeudo} activeOpacity={0.9}>
                <Text style={styles.primaryButtonText}>Obtener Adeudo</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'resultados' && (
          <DesgloseConceptos conceptos={conceptos} placa={placa} adeudo={adeudo} />
        )}

        {activeTab === 'repuve' && (
          <View style={{ paddingHorizontal: 16 }}>
            {Platform.OS === 'web' ? (
              <View style={styles.card}>
                <Text style={styles.bodyText}>Abrir Repuve en el navegador:</Text>
                <TouchableOpacity onPress={() => Linking.openURL(REPUVE_URL)} style={[styles.primaryButton, { marginTop: 12 }]} activeOpacity={0.9}>
                  <Text style={styles.primaryButtonText}>Abrir Repuve</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ height: 520 }}>
                <WebView source={{ uri: REPUVE_URL }} style={{ flex: 1, backgroundColor: '#0f1113' }} />
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0f1113',
  },
  container: {
    flex: 1,
    backgroundColor: '#0f1113',
  },
  headerBar: {
    backgroundColor: '#0f1113',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#15181b',
  },
  headerTitle: {
    color: '#e4e7eb',
    fontSize: 20,
    fontWeight: '700',
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12 },
  tabChip: {
    backgroundColor: '#15181b',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8 },
  tabChipActive: {
    backgroundColor: '#00d19d' },
  tabChipText: {
    color: '#98a2b3',
    fontWeight: '600' },
  tabChipTextActive: {
    color: '#0f1113',
    fontWeight: '700' },
  card: {
    backgroundColor: '#15181b',
    borderRadius: 16,
    padding: 16,
    marginTop: 16 },
  subTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700' },
  sectionTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingTop: 12 },
  bodyText: {
    color: 'white' },
  muted: {
    color: '#98a2b3' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2b2f33',
    borderRadius: 12,
    backgroundColor: '#1c1f22',
    paddingHorizontal: 10,
    marginBottom: 10 },
  input: {
    flex: 1,
    height: 44,
    color: '#e4e7eb' },
  imagePickBox: {
    width: 220,
    height: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2b2f33',
    backgroundColor: '#1c1f22',
    overflow: 'hidden',
    alignSelf: 'center' },
  imagePreview: {
    width: '100%',
    height: '100%' },
  primaryButton: {
    backgroundColor: '#00d19d',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4 },
  primaryButtonText: {
    color: '#0f1113',
    fontWeight: '700' },
  ocrDisclaimer: {
    color: '#8b949e',
    fontSize: 12,
    marginTop: 8,
    paddingHorizontal: 2,
    textAlign: 'center',
  },
});