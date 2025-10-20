import React, {useEffect, useState} from 'react';
import {Text, View, TouchableOpacity, StyleSheet, SafeAreaView, Alert, TextInput, KeyboardAvoidingView, ScrollView, Platform, ActivityIndicator, Image, Pressable} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { MaterialIcons, FontAwesome5, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

const OCRComponent = ({ navigation }) => {

    const [propietario, setPropietario] = useState('');
    const [niv, setNiv] = useState('');
    const [motor, setMotor] = useState('');
    const [placa, setPlaca] = useState('');
    const [picture, setPicture] = useState(null);
    const [imageSelected, setImageSelected] = useState(false);
    const [loading, setLoading] = useState(false);
    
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
        setLoading(false);
        return value || null;
    };

    const obtenerTexto = async () => {
        setLoading(true);
        if (!picture) {
            console.error("No se ha seleccionado ninguna imagen.");
            return;
        }

        const base64 = await FileSystem.readAsStringAsync(picture, { encoding: FileSystem.EncodingType.Base64 });
        const API_KEY = 'AIzaSyCQJb3osWDI0DKIHiMdvdUjkhkRVW3of1o';
        const url = `https://vision.googleapis.com/v1/images:annotate?key=${API_KEY}`;
        const payload = {
            requests: [
                {
                    image: {
                        content: base64,
                    },
                    features: [
                        {
                            type: "TEXT_DETECTION",
                            maxResults: 10,
                        },
                    ],
                },
            ],
        };

        try{
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });
            if(!response.ok){
                console.error("Error: ", response.status, await response.text());
                return;
            }
            const result = await response.json();
            const rawText = result.responses[0].fullTextAnnotation.text;

            //console.log('Texto extraído: ', rawText);

            setPropietario(extraerCampo(rawText, "PROPIETARIO") || '');
            setNiv(extraerCampo(rawText, "NIV") || '');
            setMotor(extraerCampo(rawText, "MOTOR") || '');
            setPlaca(extraerCampo(rawText, "PLACAS") || '');
        } catch (error) {
            console.error("Error: ", error);
            setLoading(false);
        }
        setLoading(false);
    };

    const pickImage = async () => {
        try {
            const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
            const { status: galleryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
            if (cameraStatus !== 'granted' || galleryStatus !== 'granted') {
                console.log('Se requieren permisos para acceder a la cámara y la galería');
                return;
            }
    
            const options = {
                mediaTypes: ['images', 'videos'],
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
                setImageSelected(true);
            }
        } catch (error) {
            console.log('Error al seleccionar la imagen: ', error);
        }
    };

    useEffect(() => { 
        if(imageSelected){
            obtenerTexto();
            setImageSelected(false);
        }
    }, [imageSelected]);

    const construirJSON = async () => {
        const data = {
            "placa": placa,
            "niv": niv,
            "propietario": propietario,
            "motor": motor,
        }
        const json = JSON.stringify(data);
        navigation.navigate('Informacion Vehicular', { json });
    };
    
    if (loading) {
        return (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F0F4F8' }}>
            <ActivityIndicator size="large" color="#7B9FD3" />
            <Text style={{color: '#5D6E7E', marginTop: 10, fontWeight: '500'}}>Cargando...</Text>
          </View>
        );
      }
    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
            keyboardVerticalOffset={Platform.select({ ios: 100, android: 500 })}
        >
            <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
                <SafeAreaView style={styles.container}>
                    <Pressable style={styles.imageContainer} onPress={pickImage}>
                        {picture ? (
                            <>
                                <Image source={{ uri: picture }} style={styles.imagePreview} />
                                <View style={styles.imageLabel}>
                                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" style={{marginRight: 5}} />
                                    <Text style={styles.imageLabelText}>Imagen seleccionada</Text>
                                </View>
                            </>
                        ) : (
                            <View style={styles.placeholderContainer}>
                                <MaterialIcons name="add-a-photo" size={50} color="#7B9FD3" style={{marginBottom: 10}} />
                                <Text style={styles.placeholderText}>Seleccionar Imagen</Text>
                            </View>
                        )}
                    </Pressable>
                    
                    {/* Aviso OCR */}
                    <Text style={styles.ocrDisclaimer}>
                        El reconocimiento de texto en imágenes para el autorrellenado no es 100% seguro; verifique la información antes de guardar el registro. Documentos soportados: tarjeta de circulación.
                    </Text>

                    <TouchableOpacity style={styles.button} onPress={construirJSON}>
                        <MaterialIcons name="search" size={20} color="#FFFFFF" style={{marginRight: 8}} />
                        <Text style={styles.buttonText}>Obtener Adeudo</Text>
                    </TouchableOpacity>
                    
                    <View style={styles.formContainer}>
                        <Text style={styles.label}>
                            {/* <FontAwesome5 name="user-alt" size={14} color="#5D6E7E" style={{marginRight: 5}} /> */}
                            Propietario:
                        </Text>
                        <View style={styles.inputContainer}>
                            <FontAwesome5 name="user-alt" size={18} color="#7B9FD3" style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={propietario}
                                onChangeText={setPropietario}
                                placeholderTextColor="#A0AEC0"
                                placeholder="Nombre del propietario"
                            />
                        </View>
                        
                        <Text style={styles.label}>
                            {/* <MaterialCommunityIcons name="car-info" size={16} color="#5D6E7E" style={{marginRight: 5}} /> */}
                            NIV:
                        </Text>
                        <View style={styles.inputContainer}>
                            <MaterialCommunityIcons name="car-info" size={20} color="#7B9FD3" style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={niv}
                                onChangeText={setNiv}
                                placeholderTextColor="#A0AEC0"
                                placeholder="Número de identificación vehicular"
                            />
                        </View>
                        
                        <Text style={styles.label}>
                            {/* <MaterialCommunityIcons name="engine" size={16} color="#5D6E7E" style={{marginRight: 5}} /> */}
                            No. Motor:
                        </Text>
                        <View style={styles.inputContainer}>
                            <MaterialCommunityIcons name="engine" size={20} color="#7B9FD3" style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={motor}
                                onChangeText={setMotor}
                                placeholderTextColor="#A0AEC0"
                                placeholder="Número de motor"
                            />
                        </View>
                        
                        <Text style={styles.label}>
                            {/* <FontAwesome5 name="car" size={14} color="#5D6E7E" style={{marginRight: 5}} /> */}
                            Placas:
                        </Text>
                        <View style={styles.inputContainer}>
                            <FontAwesome5 name="car" size={18} color="#7B9FD3" style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={placa}
                                onChangeText={setPlaca}
                                placeholderTextColor="#A0AEC0"
                                placeholder="Número de placas"
                            />
                        </View>
                    </View>
                </SafeAreaView>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        padding: 20,
        flex: 1,
        justifyContent: 'center',
        backgroundColor: '#F0F4F8', // Fondo gris pastel claro
        alignItems: 'center',
    },
    formContainer: {
        width: '100%',
        marginTop: 10,
        padding: 15,
        backgroundColor: '#FFFFFF',
        borderRadius: 15,
        shadowColor: '#7B9FD3',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
    },
    button: {
        backgroundColor: '#7B9FD3', // Azul pastel
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 10,
        marginVertical: 15,
        shadowColor: '#5D6E7E',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 2,
        width: '80%',
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        height: 50,
        borderWidth: 1.5,
        borderColor: "#D1D9E6", // Gris claro para bordes
        borderRadius: 12,
        backgroundColor: "#FFFFFF",
        marginBottom: 15,
        shadowColor: '#7B9FD3',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 1,
    },
    inputIcon: {
        paddingHorizontal: 10,
    },
    input: {
        flex: 1,
        height: '100%',
        fontSize: 15,
        color: "#5D6E7E", // Gris oscuro para texto
        paddingRight: 15,
    },
    label: {
        fontSize: 14,
        fontWeight: "600",
        marginBottom: 5,
        color: "#5D6E7E", // Gris oscuro para etiquetas
        marginLeft: 5,
        flexDirection: 'row',
        alignItems: 'center',
    },
    imageContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 220,
        height: 220,
        borderRadius: 15,
        backgroundColor: '#FFFFFF',
        marginBottom: 10,
        shadowColor: '#7B9FD3',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
        borderWidth: 2,
        borderColor: '#F3E5AB', // Borde amarillo pastel
        overflow: 'hidden',
    },
    imagePreview: {
        width: '100%',
        height: '100%',
        borderRadius: 13,
    },
    imageLabel: {
        position: 'absolute',
        bottom: 0,
        width: '100%',
        backgroundColor: 'rgba(123, 159, 211, 0.7)', // Azul pastel semi-transparente
        padding: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    imageLabelText: {
        color: '#FFFFFF',
        textAlign: 'center',
        fontWeight: '500',
    },
    placeholderContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        backgroundColor: '#FFFFFF', // Fondo blanco
    },
    placeholderText: {
        color: '#5D6E7E',
        fontSize: 16,
        fontWeight: '600',
    },
    ocrDisclaimer: {
        color: '#5D6E7E',
        fontSize: 12,
        textAlign: 'center',
        marginTop: 8,
    },
});

export default OCRComponent;