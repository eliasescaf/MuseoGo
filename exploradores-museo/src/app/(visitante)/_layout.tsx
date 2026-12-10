import { Tabs } from 'expo-router/js-tabs';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function VisitanteLayout() {
    const insets = useSafeAreaInsets();
    
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: "#3b82f6",
                tabBarInactiveTintColor: "#94a3b8",
                tabBarStyle: {
                    backgroundColor: "white",
                    borderTopWidth: 1,
                    borderTopColor: "#f1f5f9",
                    height: 70 + insets.bottom, 
                    paddingBottom: 10 + insets.bottom,
                    paddingTop: 10,
                },
                tabBarLabelStyle: {
                    fontSize: 12,
                    fontWeight: "600",
                }
            }}
        >
            <Tabs.Screen
                name="caminos/index"
                options={{
                    title: 'Explorar',
                    tabBarIcon: ({ color }) => <MaterialCommunityIcons name="map-marker-path" size={24} color={color as string} />,
                }}
            />
            
            <Tabs.Screen
                name="progreso"
                options={{
                    title: 'Mi Progreso',
                    tabBarIcon: ({ color }) => <MaterialCommunityIcons name="trophy-outline" size={24} color={color as string} />,
                }}
            />

            <Tabs.Screen
                name="caminos/[id]"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: 'none' }, 
                    tabBarStyle: { display: 'none' } 
                }}
            />
            
            <Tabs.Screen
                name="mision-activa/[id]"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: 'none' },
                    tabBarStyle: { display: 'none' } 
                }}
            />
            
            <Tabs.Screen
                name="resultados-camino"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: 'none' },
                    tabBarStyle: { display: 'none' }
                }}
            />

            {/* Multijugador (GRP01-GRP04) */}
            <Tabs.Screen
                name="salas/unirse"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: 'none' },
                    tabBarStyle: { display: 'none' }
                }}
            />
            <Tabs.Screen
                name="sala/[id]"
                options={{
                    tabBarButton: () => null,
                    tabBarItemStyle: { display: 'none' },
                    tabBarStyle: { display: 'none' }
                }}
            />
        </Tabs>
    );
}