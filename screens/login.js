import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Button, Alert } from 'react-native';
import { supabase } from '../supabase'; // Asegúrate de tener esta configuración

export const Login = ({ onNavigate }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    try {
      // Validar si los campos están vacíos
      if (!email || !password) {
        Alert.alert('Error', 'Por favor ingresa el correo y la contraseña');
        return;
      }
      const trimmedEmail = email.trim();
      const trimmedPassword = password.trim();

      console.log(trimmedEmail, trimmedPassword); // Agrega este console.log para verificar los valores de email y password en la consola del navegador

      // Autenticación con Supabase
      let { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: trimmedPassword,
      });

      if (error) {
        throw error;
      }

      // Si el login es exitoso, redirigimos a la pantalla principal
      Alert.alert('Bienvenido', 'Has iniciado sesión correctamente');
      //navigation.navigate('Home'); // Asegúrate de tener la pantalla "Home" en tu stack de navegación
    } catch (error) {
      // Manejo de errores
      Alert.alert('Error', error.message || 'Error al iniciar sesión');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Iniciar sesión</Text>

      <TextInput
        style={styles.input}
        placeholder="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <TextInput
        style={styles.input}
        placeholder="Contraseña"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
      />
      <Text style={styles.toggleText} onPress={() => setShowPassword((v) => !v)}>
        {showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
      </Text>

      <Button title="Iniciar sesión" onPress={handleLogin} />

      <Text style={styles.registerText} onPress={() => onNavigate('Register')}>
        ¿No tienes una cuenta? Regístrate aquí.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff', 
  },
  title: {
    fontSize: 24,
    marginBottom: 20,
    fontWeight: 'bold',
  },
  input: {
    height: 40,
    width: '100%',
    borderColor: '#ccc',
    borderWidth: 1,
    marginBottom: 12,
    paddingLeft: 10,
  },
  toggleText: {
    alignSelf: 'flex-start',
    marginBottom: 12,
    color: 'blue',
    textDecorationLine: 'underline',
  },

  registerText: {
    marginTop: 20,
    color: 'blue',
    textDecorationLine: 'underline',
  },
});

