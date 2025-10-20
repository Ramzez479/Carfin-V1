import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ActivityIndicator, FlatList, ScrollView } from 'react-native';
import { MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

const Tab = createBottomTabNavigator();

const DesgloceConceptos = ({ conceptos, placa, adeudo }) => {
    const renderItem = ({ item }) => (
        <View style={styles.itemContainer}>
            <View style={styles.itemTitleContainer}>
                <MaterialCommunityIcons name="file-document-outline" size={20} color="#7B9FD3" />
                <Text style={styles.itemTitle} selectable>{item.tipo}</Text>
            </View>
            {item.items.map((subitem, index) => (
                <View key={index} style={styles.subItemContainer}>
                    <Text style={styles.itemDescription} selectable>{subitem.descripcion}</Text>
                    <Text style={styles.itemAmount} selectable>{subitem.monto}</Text>
                </View>
            ))}
            <View style={styles.itemTotalContainer}>
                <Text style={styles.itemTotalAmount} selectable>Total: {item.montoTotal}</Text>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollViewContent}>
                <View style={styles.headerContainer}>
                    <View style={styles.infoContainer}>
                        <FontAwesome5 name="car" size={20} color="#7B9FD3" />
                        <Text style={styles.label} selectable> Vehículo con placa: {placa}</Text>
                    </View>
                    <View style={styles.infoContainer}>
                        <MaterialIcons name="attach-money" size={24} color="#7B9FD3" />
                        <Text style={styles.label} selectable>Adeudo total: {adeudo}</Text>
                    </View>
                </View>
                <Text style={styles.sectionTitle}>Desglose de conceptos:</Text>
                <FlatList
                    data={conceptos}
                    renderItem={renderItem}
                    keyExtractor={(item, index) => index.toString()}
                    scrollEnabled={false}
                />
            </ScrollView>
        </SafeAreaView>
    );
};

const WebViewComponent = () => {
    return (
        <WebView source={{ uri: 'https://www2.repuve.gob.mx:8443/ciudadania/' }} style={{ flex: 1 }} />
    );
};

const ResponseComponent = ({ route }) => {
    const [loading, setLoading] = useState(false);
    const { json } = route.params;
    const data = JSON.parse(json);
    const [adeudo, setAdeudo] = useState("");
    const [placa, setPlaca] = useState("");
    const [conceptos, setConceptos] = useState([]);

    const obtenerAdeudo = async () => {
        try {
            setLoading(true);
            const response = await fetch("https://adeudo-vehicular-jalisco-production.up.railway.app/adeudos", {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data),
            });

            if (response.ok) {
                const json = await response.json();
                setAdeudo(json.data[0].total);
                setPlaca(json.data[0].placa);
                setConceptos(json.data[0].conceptos);
            } else {
                console.error("Error en la petición: ", response.status);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        obtenerAdeudo();
    }, []);

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#7B9FD3" />
                <Text style={styles.loadingText}>Cargando...</Text>
            </View>
        );
    }

    return (
        <Tab.Navigator screenOptions={
            ({route}) => ({
            tabBarIcon: ({focused, color, size}) => {
                let iconName;
                if (route.name === 'Desglose de conceptos') {
                    iconName = focused ? 'file-document' : 'file-document-outline';
                    color = focused ? '#7B9FD3' : color;
                } else if (route.name === 'Repuve') {
                    iconName = focused ? 'car' : 'car';
                    color = focused ? '#7B9FD3' : color;
                }
                return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
            },
            headerShown: false,
            tabBarActiveTintColor: '#7B9FD3',
            })}>
            <Tab.Screen name="Desglose de conceptos" >
                {() => <DesgloceConceptos conceptos={conceptos} placa={placa} adeudo={adeudo}/>}
            </Tab.Screen>
            <Tab.Screen name="Repuve" component={WebViewComponent} />
        </Tab.Navigator>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F0F4F8',
    },
    scrollViewContent: {
        padding: 20,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F0F4F8',
    },
    loadingText: {
        marginTop: 10,
        color: '#5D6E7E',
        fontSize: 16,
    },
    headerContainer: {
        backgroundColor: '#F3E5AB',
        borderRadius: 15,
        padding: 15,
        marginBottom: 20,
        shadowColor: '#7B9FD3',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
    },
    infoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    label: {
        fontSize: 18,
        color: '#5D6E7E',
        marginLeft: 10,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: '#5D6E7E',
        marginBottom: 10,
    },
    itemContainer: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#7B9FD3',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    itemTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    itemTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#5D6E7E',
        marginLeft: 10,
    },
    subItemContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 5,
    },
    itemDescription: {
        fontSize: 14,
        color: '#5D6E7E',
        flex: 1,
    },
    itemAmount: {
        fontSize: 14,
        color: '#5D6E7E',
        fontWeight: '500',
    },
    itemTotalContainer: {
        borderTopWidth: 1,
        borderTopColor: '#D1D9E6',
        marginTop: 10,
        paddingTop: 10,
    },
    itemTotalAmount: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#7B9FD3',
        textAlign: 'right',
    },
});

export default ResponseComponent;