// App.js
import React from 'react';
import {Provider} from 'react-redux';
import {SafeAreaView, StyleSheet} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import store from './store';
import BLEScanner from './BLEScanner';
import MapView from './MapView';
import IndoorMapScreen from './IndoorMapScreen';
import NearbyDevices from './NearbyDevices';
import BLEScan from './BLEScan';
import Home from './Home';
import CategoryOptionsScreen from './CategoryOptionsScreen';
import DeviceConnectedScreen from './DeviceConnectedScreen';
import WriteConfigurationScreen from './WriteConfigurationScreen';
import OTAUpdateScreen from './OTAUpdateScreen';

const Stack = createStackNavigator();

const App = () => {
  return (
    <GestureHandlerRootView style={styles.container}>
      <Provider store={store}>
        <NavigationContainer>
          <SafeAreaView style={styles.container}>
            <Stack.Navigator
              initialRouteName="Home"
              screenOptions={{
                headerStyle: {
                  backgroundColor: '#000865',
                },
                headerTintColor: '#fff',
                headerTitleStyle: {
                  fontWeight: 'bold',
                },
              }}>
              <Stack.Screen
                name="Home"
                component={Home}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="CategoryOptionsScreen"
                component={CategoryOptionsScreen}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="BLEScanner"
                component={BLEScanner}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="DeviceConnectedScreen"
                component={DeviceConnectedScreen}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="WriteConfigurationScreen"
                component={WriteConfigurationScreen}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="OTAUpdateScreen"
                component={OTAUpdateScreen}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="BLEScan"
                component={BLEScan}
                options={{headerShown: false}}
              />
              <Stack.Screen
                name="MapView"
                component={MapView}
                options={{title: 'Map View'}}
              />
              <Stack.Screen
                name="IndoorMapScreen"
                component={IndoorMapScreen}
                options={{title: 'Indoor Map'}}
              />
              <Stack.Screen
                name="Nearby"
                component={NearbyDevices}
                options={{title: 'Nearby Devices'}}
              />
            </Stack.Navigator>
          </SafeAreaView>
        </NavigationContainer>
      </Provider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
});

export default App;
