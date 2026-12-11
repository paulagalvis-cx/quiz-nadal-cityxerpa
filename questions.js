// Preguntes del quiz. "c" és la posició de la resposta correcta (0, 1, 2 o 3).
// L'ordre de les respostes es barreja sol quan es crea una partida nova.
// Ordre: s'alternen xifres i bromes de l'oficina; acaba amb el premi i els 10 anys.
window.QUESTIONS = [
  {q: "Com es diu el bot de Slack que respon els dubtes de la plataforma?", a: ["Xerpabot","Helpbot","DubteBot","Bernat"], c: 1},
  {q: "Quin servei nou va obrir CityXerpa a l'abril d'aquest any?", a: ["Taxi","Pay","Reserves de Bus","Bugaderia a domicili"], c: 0},
  {q: "Quin ha estat el mes rècord de comandes del 2026?", a: ["Gener","Març","Maig","Octubre"], c: 1},
  {q: "Quina ha estat la gran protagonista de les incidències de l'oficina aquest any?", a: ["La impressora","La cafetera","El wifi","La porta de l'oficina"], c: 1},
  {q: "Què es ven més a andorra.com?", a: ["eSIM","Experiències","Reserves d'hotel","Taxi"], c: 0},
  {q: "Què diu un client quan la comanda arriba tard?", a: ["Que deixarà de demanar","Que els seus fills moriran de gana","Que trucarà a la policia","Que ens posarà una ressenya"], c: 1},
  {q: "Quin xerpa ha fet més entregues aquest any?", a: ["José C.","Adrià O.","Paulo C.","Rudolf"], c: 0},
  {q: "Quina frase porta l'etiqueta de dins del nou gorro de CityXerpa?", a: ["Fet amb amor a Andorra","Made to Move","Exciting roads ahead","Talla única"], c: 1},
  {q: "Des de quin comerç de Pay els clients han rebut més cashback el 2026?", a: ["Perruqueria NG","Bolirana Café-Bar","News&Coffee","Garatge Novavista"], c: 0},
  {q: "Què no porten mai les cartes que envien els partners?", a: ["Fotos","Preus","Zero faltes d'ortografia","Al·lèrgens"], c: 2},
  {q: "Quin partner prepara més ràpid les comandes?", a: ["Burger Brothers La Massana","Viena Carlemany","Las Muns Andorra","Hincha"], c: 0},
  {q: "Quin premi ha rebut CityXerpa aquest 2026?", a: ["Premi a la millor cafetera de l'any","Premi a l'impuls del comerç local","Premi a l'Emprenedoria i la Innovació","Premi a la millor startup tecnològica d'Andorra"], c: 2},
  {q: "Després d'Espanya i França, de quin país provenen més clients turistes de CityXerpa?", a: ["Portugal","Regne Unit","Alemanya","Argentina"], c: 1},
  {q: "Quin dia es va entregar la primera comanda de CityXerpa?", a: ["1 de gener de 2017","9 de desembre de 2016","14 de febrer de 2016","23 d'abril de 2017"], c: 1},
  {q: "De quin restaurant era la primera comanda?", a: ["Hong Kong","McDonald's","Burger Brothers","Pizzeria Casa Velezio"], c: 0},
];

// Segons per respondre cada pregunta
window.QUESTION_SECONDS = 20;
