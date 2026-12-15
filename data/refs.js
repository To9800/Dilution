/* Tables de référence LC/MS.
   Les masses (moyennes, monoisotopiques, m/z) ne sont PAS saisies à la main : elles sont calculées dans l'appli
   à partir des formules brutes et des masses atomiques (js/base.js). Seules les données ci-dessous sont saisies. */
'use strict';
const REF={};
/* Acides aminés : pKa et pI à 25 °C (valeurs classiques des manuels de biochimie, type Lehninger ; varient légèrement selon les sources) */
REF.aa=[
 ['Glycine','Gly','G','C2H5NO2',2.34,9.60,null,5.97],['Alanine','Ala','A','C3H7NO2',2.34,9.69,null,6.01],['Valine','Val','V','C5H11NO2',2.32,9.62,null,5.97],
 ['Leucine','Leu','L','C6H13NO2',2.36,9.60,null,5.98],['Isoleucine','Ile','I','C6H13NO2',2.36,9.68,null,6.02],['Proline','Pro','P','C5H9NO2',1.99,10.96,null,6.48],
 ['Phénylalanine','Phe','F','C9H11NO2',1.83,9.13,null,5.48],['Tryptophane','Trp','W','C11H12N2O2',2.38,9.39,null,5.89],['Méthionine','Met','M','C5H11NO2S',2.28,9.21,null,5.74],
 ['Sérine','Ser','S','C3H7NO3',2.21,9.15,null,5.68],['Thréonine','Thr','T','C4H9NO3',2.11,9.62,null,5.87],['Cystéine','Cys','C','C3H7NO2S',1.96,10.28,8.18,5.07],
 ['Tyrosine','Tyr','Y','C9H11NO3',2.20,9.11,10.07,5.66],['Asparagine','Asn','N','C4H8N2O3',2.02,8.80,null,5.41],['Glutamine','Gln','Q','C5H10N2O3',2.17,9.13,null,5.65],
 ['Acide aspartique','Asp','D','C4H7NO4',1.88,9.60,3.65,2.77],['Acide glutamique','Glu','E','C5H9NO4',2.19,9.67,4.25,3.22],['Lysine','Lys','K','C6H14N2O2',2.18,8.95,10.53,9.74],
 ['Arginine','Arg','R','C6H14N4O2',2.17,9.04,12.48,10.76],['Histidine','His','H','C6H9N3O2',1.82,9.17,6.00,7.59]
];
/* Adduits ESI : ajout / retrait (formules), charge signée, nombre de molécules M */
REF.adducts=[
 {n:'[M+H]+',add:'H',z:1},{n:'[M+NH4]+',add:'NH4',z:1},{n:'[M+Na]+',add:'Na',z:1},{n:'[M+K]+',add:'K',z:1},{n:'[M+Li]+',add:'Li',z:1},
 {n:'[M+H−H2O]+',add:'H',rem:'H2O',z:1},{n:'[M+H−2H2O]+',add:'H',rem:'H4O2',z:1},{n:'[M+ACN+H]+',add:'C2H4N',z:1},{n:'[M+CH3OH+H]+',add:'CH5O',z:1},{n:'[M+2Na−H]+',add:'Na2',rem:'H',z:1},
 {n:'[M]+ (ion préformé)',z:1},{n:'[M+2H]2+',add:'H2',z:2},{n:'[M+H+Na]2+',add:'HNa',z:2},{n:'[M+3H]3+',add:'H3',z:3},{n:'[2M+H]+',add:'H',z:1,m:2},{n:'[2M+Na]+',add:'Na',z:1,m:2},{n:'[2M+NH4]+',add:'NH4',z:1,m:2},
 {n:'[M−H]−',rem:'H',z:-1},{n:'[M−H2O−H]−',rem:'H3O',z:-1},{n:'[M+Cl]−',add:'Cl',z:-1},{n:'[M+Br]−',add:'Br',z:-1},{n:'[M+HCOO]−',add:'CHO2',z:-1},{n:'[M+CH3COO]−',add:'C2H3O2',z:-1},
 {n:'[M+Na−2H]−',add:'Na',rem:'H2',z:-1},{n:'[M+K−2H]−',add:'K',rem:'H2',z:-1},{n:'[M+TFA−H]−',add:'C2F3O2',z:-1},{n:'[M−2H]2−',rem:'H2',z:-2},{n:'[2M−H]−',rem:'H',z:-1,m:2},{n:'[2M+HCOO]−',add:'CHO2',z:-1,m:2}
];
/* Contaminants fréquents en LC/MS : formule + adduit ; m/z calculé */
REF.contam=[
 {n:'Siloxane cyclique D4 (octaméthylcyclotétrasiloxane)',f:'C8H24O4Si4',a:['[M+H]+','[M+NH4]+'],src:'joints, septa, air ambiant, graisses silicone'},
 {n:'Siloxane cyclique D5 (décaméthylcyclopentasiloxane)',f:'C10H30O5Si5',a:['[M+H]+','[M+NH4]+'],src:'air ambiant, cosmétiques, septa'},
 {n:'Siloxane cyclique D6',f:'C12H36O6Si6',a:['[M+H]+','[M+NH4]+'],src:'air ambiant, septa'},
 {n:'Siloxane cyclique D7',f:'C14H42O7Si7',a:['[M+H]+','[M+NH4]+'],src:'air ambiant, septa'},
 {n:'Phtalate de bis(2-éthylhexyle) (DEHP / DOP)',f:'C24H38O4',a:['[M+H]+','[M+Na]+','[2M+Na]+'],src:'plastiques souples, tubulures, gants'},
 {n:'Phtalate de dibutyle (DBP)',f:'C16H22O4',a:['[M+H]+','[M+Na]+'],src:'plastiques'},
 {n:'Érucamide',f:'C22H43NO',a:['[M+H]+','[M+Na]+'],src:'agent glissant des plastiques (tubes, embouts)'},
 {n:'Oléamide',f:'C18H35NO',a:['[M+H]+'],src:'agent glissant des plastiques'},
 {n:'Irgafos 168 (antioxydant)',f:'C42H63O3P',a:['[M+H]+','[M+Na]+'],src:'polymères (tubes, flacons)'},
 {n:'Tributylphosphate',f:'C12H27O4P',a:['[M+H]+'],src:'plastifiant, solvants'},
 {n:'Triéthylamine',f:'C6H15N',a:['[M+H]+'],src:'additif de phases mobiles, mémoire du système'},
 {n:'Diméthylsulfoxyde (DMSO)',f:'C2H6OS',a:['[M+H]+','[M+Na]+'],src:'solvant de reprise'},
 {n:'Acide palmitique',f:'C16H32O2',a:['[M−H]−'],src:'plastiques, doigts, poussière'},
 {n:'Acide stéarique',f:'C18H36O2',a:['[M−H]−'],src:'plastiques, doigts, poussière'},
 {n:'Dodécylsulfate (SDS)',f:'C12H26O4S',a:['[M−H]−'],src:'détergent'},
 {n:'Acide trifluoroacétique (TFA)',f:'C2HF3O2',a:['[M−H]−'],src:'additif (forte suppression en ESI−, mémoire)'}
];
REF.repeat=[
 {n:'Polyéthylène glycol (PEG)',f:'C2H4O',src:'détergents (Triton, Tween), crèmes, lingettes, plastiques'},
 {n:'Polypropylène glycol (PPG)',f:'C3H6O',src:'lubrifiants, antimousses'},
 {n:'Polydiméthylsiloxane (PDMS)',f:'C2H6OSi',src:'graisses silicone, septa, joints'}
];
/* Solvants LC/MS : densité à 20 °C (g/mL), ébullition (°C), coupure UV (nm), miscibilité à l'eau */
REF.solv=[
 ['Eau','H2O',0.998,100,190,'—'],['Méthanol','CH4O',0.791,64.7,205,'oui'],['Acétonitrile','C2H3N',0.786,81.6,190,'oui'],
 ['Éthanol','C2H6O',0.789,78.4,210,'oui'],['Isopropanol (2-propanol)','C3H8O',0.785,82.5,205,'oui'],['Acétone','C3H6O',0.790,56.1,330,'oui'],
 ['Tétrahydrofurane (THF)','C4H8O',0.889,66,212,'oui'],['Diméthylsulfoxyde (DMSO)','C2H6OS',1.100,189,268,'oui'],
 ['Acétate d\'éthyle','C4H8O2',0.902,77.1,256,'partielle'],['Dichlorométhane','CH2Cl2',1.326,39.6,233,'non'],['Chloroforme','CHCl3',1.489,61.2,245,'non'],
 ['n-Hexane','C6H14',0.659,69,195,'non'],['Acide formique (≥ 98 %)','CH2O2',1.220,100.8,null,'oui'],['Acide acétique (glacial)','C2H4O2',1.049,118,null,'oui']
];
/* Tampons et additifs volatils compatibles MS */
REF.buffers=[
 ['Acide formique','HCOOH','3,75','—','0,05–0,1 % (v/v)','ESI+ (protonation), aussi ESI−'],
 ['Acide acétique','CH3COOH','4,76','—','0,05–1 % (v/v)','ESI− et ESI+'],
 ['Formiate d\'ammonium','HCOONH4','3,75 / 9,25','2,8–4,8 et 8,2–10,2','5–20 mM','ESI+ et ESI−, HILIC'],
 ['Acétate d\'ammonium','CH3COONH4','4,76 / 9,25','3,8–5,8 et 8,2–10,2','5–20 mM','ESI+ et ESI−, HILIC'],
 ['Bicarbonate d\'ammonium','NH4HCO3','6,35 / 9,25 / 10,33','5,4–7,4 et 8,2–11','5–20 mM','pH basique, peu stable (CO2)'],
 ['Ammoniaque','NH4OH','9,25','8,2–10,2','0,01–0,1 %','ESI−, pH basique'],
 ['Fluorure d\'ammonium','NH4F','3,17 (HF)','—','0,2–1 mM','améliore souvent l\'ESI−'],
 ['Acide trifluoroacétique','CF3COOH','< 1','—','≤ 0,05 % si nécessaire','forte suppression du signal, mémoire : à éviter en MS']
];
REF.avoid='À éviter en LC/MS (non volatils, encrassent la source ou suppriment le signal) : phosphates, sulfates, borates, citrates, NaCl/KCl, Tris, HEPES, détergents (SDS, Triton, Tween), PEG, agents chélatants (EDTA) à forte dose.';
REF.prefix=[['yotta','Y','10²⁴'],['zetta','Z','10²¹'],['exa','E','10¹⁸'],['péta','P','10¹⁵'],['téra','T','10¹²'],['giga','G','10⁹'],['méga','M','10⁶'],['kilo','k','10³'],['hecto','h','10²'],['déca','da','10¹'],
 ['déci','d','10⁻¹'],['centi','c','10⁻²'],['milli','m','10⁻³'],['micro','µ','10⁻⁶'],['nano','n','10⁻⁹'],['pico','p','10⁻¹²'],['femto','f','10⁻¹⁵'],['atto','a','10⁻¹⁸'],['zepto','z','10⁻²¹'],['yocto','y','10⁻²⁴']];
REF.const=[
 ['Constante d\'Avogadro','N_A','6,022 140 76 × 10²³ mol⁻¹','exacte (SI 2019)'],
 ['Constante des gaz parfaits','R','8,314 462 618 J·mol⁻¹·K⁻¹','exacte (SI 2019)'],
 ['Constante de Faraday','F','96 485,332 12 C·mol⁻¹','exacte (SI 2019)'],
 ['Charge élémentaire','e','1,602 176 634 × 10⁻¹⁹ C','exacte (SI 2019)'],
 ['Constante de Boltzmann','k_B','1,380 649 × 10⁻²³ J·K⁻¹','exacte (SI 2019)'],
 ['Unité de masse atomique (dalton)','u, Da','1,660 539 07 × 10⁻²⁷ kg',''],
 ['Masse de l\'électron','mₑ','0,000 548 580 u',''],
 ['Masse du proton','m_p','1,007 276 467 u','utilisée pour [M+H]⁺ / [M−H]⁻'],
 ['Masse du neutron','m_n','1,008 664 916 u',''],
 ['Zéro absolu','','0 K = −273,15 °C','exacte'],
 ['Atmosphère normale','atm','101 325 Pa = 1,013 25 bar','exacte']
];
REF.ghs=[
 ['SGH01','💣','Explosif','Explosifs instables, matières autoréactives'],
 ['SGH02','🔥','Inflammable','Gaz, liquides, solides inflammables (méthanol, acétonitrile…)'],
 ['SGH03','⭕','Comburant','Peut provoquer ou aggraver un incendie'],
 ['SGH04','🧯','Gaz sous pression','Bouteilles de gaz (azote, argon…)'],
 ['SGH05','🧪','Corrosif','Corrosion cutanée, lésions oculaires graves, corrosif pour les métaux'],
 ['SGH06','☠️','Toxicité aiguë','Toxique ou mortel (ingestion, contact, inhalation)'],
 ['SGH07','❗','Nocif / irritant','Irritation, sensibilisation cutanée, somnolence'],
 ['SGH08','⚕️','Danger grave pour la santé','Cancérogène, mutagène, reprotoxique, toxicité pour les organes'],
 ['SGH09','🐟','Dangereux pour l\'environnement','Toxicité aquatique']
];
REF.hphr=[
 ['H225','Liquide et vapeurs très inflammables'],['H226','Liquide et vapeurs inflammables'],['H290','Peut être corrosif pour les métaux'],
 ['H301','Toxique en cas d\'ingestion'],['H302','Nocif en cas d\'ingestion'],['H311','Toxique par contact cutané'],['H312','Nocif par contact cutané'],
 ['H314','Provoque de graves brûlures de la peau et de graves lésions des yeux'],['H315','Provoque une irritation cutanée'],['H319','Provoque une sévère irritation des yeux'],
 ['H331','Toxique par inhalation'],['H332','Nocif par inhalation'],['H335','Peut irriter les voies respiratoires'],['H336','Peut provoquer somnolence ou vertiges'],
 ['H351','Susceptible de provoquer le cancer'],['H370','Risque avéré d\'effets graves pour les organes'],
 ['H373','Risque présumé d\'effets graves pour les organes à la suite d\'expositions répétées ou d\'une exposition prolongée'],['H400','Très toxique pour les organismes aquatiques']
];
