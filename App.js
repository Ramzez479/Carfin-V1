import React, { useState } from 'react';
import { Login } from './screens/login';
import Register from './screens/register';

//const Stack = createNativeStackNavigator();

const App = () => {
  const [route, setRoute] = useState('Login');
  const navigate = (screen) => setRoute(screen);
  return route === 'Login' ? (
    <Login onNavigate={navigate} />
  ) : (
    <Register onNavigate={navigate} />
  );
};

export default App;
