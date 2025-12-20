

// for learning 

class car {
  drive() {
    console.log("class car");
  }
}

const myCar = new car();

class ElectricCar extends car {
  electric(){
    console.log("class ElectricCar extends car");
  }
}



function Home() {

const myElectricCar = new ElectricCar();
myCar.drive();  
myElectricCar.electric();
myElectricCar.drive();


  return (
    <h1 className="text-3xl font-bold underline text-green-500">
      Test
    </h1>
  )
}

export default Home;

  