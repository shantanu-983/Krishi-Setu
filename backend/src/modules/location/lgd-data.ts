/**
 * ============================================================================
 * FILE: backend/src/modules/location/lgd-data.ts
 * PURPOSE: Government of India Local Government Directory (LGD) aur Census
 *          classifications par aadharit authoritative Pan-India location dataset.
 *
 * SCOPE:
 *   - Sabhi 28 States + 8 Union Territories (36 total)
 *   - Official districts aur authentic local sub-district titles
 *     (Tehsil / Taluk / Taluka / Mandal / Revenue Circle / Circle / Sub-District)
 *
 * USED BY: `administrative.service.ts` (static lookup fallback & DB sync source).
 * ============================================================================
 */

export interface LGDSubDistrict {
  code: string;
  name: string;
}

export interface LGDDistrict {
  code: string;
  name: string;
  subDistricts: LGDSubDistrict[];
}

export interface LGDState {
  code: string;
  name: string;
  type: 'STATE' | 'UT';
  subDistrictLabel: 'Tehsil' | 'Taluk' | 'Taluka' | 'Mandal' | 'Revenue Circle' | 'Circle' | 'Sub-District';
  districts: LGDDistrict[];
}

export const LGD_ADMINISTRATIVE_DATA: LGDState[] = [
  // ── 28 STATES ──────────────────────────────────────────────────────────────
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    type: 'STATE',
    subDistrictLabel: 'Mandal',
    districts: [
      {
        code: 'AP-ANA',
        name: 'Ananthapuramu',
        subDistricts: [
          { code: 'AP-ANA-01', name: 'Anantapur' },
          { code: 'AP-ANA-02', name: 'Dharmavaram' },
          { code: 'AP-ANA-03', name: 'Gooty' },
          { code: 'AP-ANA-04', name: 'Tadipatri' },
          { code: 'AP-ANA-05', name: 'Kalyandurg' },
        ],
      },
      {
        code: 'AP-CHI',
        name: 'Chittoor',
        subDistricts: [
          { code: 'AP-CHI-01', name: 'Chittoor' },
          { code: 'AP-CHI-02', name: 'Palamaner' },
          { code: 'AP-CHI-03', name: 'Nagari' },
          { code: 'AP-CHI-04', name: 'Kuppam' },
        ],
      },
      {
        code: 'AP-EGO',
        name: 'East Godavari',
        subDistricts: [
          { code: 'AP-EGO-01', name: 'Rajahmundry Urban' },
          { code: 'AP-EGO-02', name: 'Rajahmundry Rural' },
          { code: 'AP-EGO-03', name: 'Kovvur' },
          { code: 'AP-EGO-04', name: 'Nidadavole' },
        ],
      },
      {
        code: 'AP-GUN',
        name: 'Guntur',
        subDistricts: [
          { code: 'AP-GUN-01', name: 'Guntur East' },
          { code: 'AP-GUN-02', name: 'Guntur West' },
          { code: 'AP-GUN-03', name: 'Tenali' },
          { code: 'AP-GUN-04', name: 'Mangalagiri' },
        ],
      },
      {
        code: 'AP-KRI',
        name: 'Krishna',
        subDistricts: [
          { code: 'AP-KRI-01', name: 'Machilipatnam' },
          { code: 'AP-KRI-02', name: 'Gudivada' },
          { code: 'AP-KRI-03', name: 'Vuyyuru' },
          { code: 'AP-KRI-04', name: 'Avanigadda' },
        ],
      },
      {
        code: 'AP-KUR',
        name: 'Kurnool',
        subDistricts: [
          { code: 'AP-KUR-01', name: 'Kurnool Urban' },
          { code: 'AP-KUR-02', name: 'Adoni' },
          { code: 'AP-KUR-03', name: 'Yemmiganur' },
          { code: 'AP-KUR-04', name: 'Kodumur' },
        ],
      },
      {
        code: 'AP-NTR',
        name: 'NTR (Vijayawada)',
        subDistricts: [
          { code: 'AP-NTR-01', name: 'Vijayawada Urban' },
          { code: 'AP-NTR-02', name: 'Vijayawada Rural' },
          { code: 'AP-NTR-03', name: 'Tiruvuru' },
          { code: 'AP-NTR-04', name: 'Jaggayyapeta' },
        ],
      },
      {
        code: 'AP-VSP',
        name: 'Visakhapatnam',
        subDistricts: [
          { code: 'AP-VSP-01', name: 'Visakhapatnam Urban' },
          { code: 'AP-VSP-02', name: 'Bheemunipatnam' },
          { code: 'AP-VSP-03', name: 'Gajuwaka' },
          { code: 'AP-VSP-04', name: 'Anandapuram' },
        ],
      },
      {
        code: 'AP-SRI',
        name: 'Srikakulam',
        subDistricts: [
          { code: 'AP-SRI-01', name: 'Srikakulam' },
          { code: 'AP-SRI-02', name: 'Amadalavalasa' },
          { code: 'AP-SRI-03', name: 'Palasa' },
          { code: 'AP-SRI-04', name: 'Tekkali' },
        ],
      },
      {
        code: 'AP-VZM',
        name: 'Vizianagaram',
        subDistricts: [
          { code: 'AP-VZM-01', name: 'Vizianagaram' },
          { code: 'AP-VZM-02', name: 'Bobbili' },
          { code: 'AP-VZM-03', name: 'Cheepurupalle' },
        ],
      },
      {
        code: 'AP-NEL',
        name: 'Sri Potti Sriramulu Nellore',
        subDistricts: [
          { code: 'AP-NEL-01', name: 'Nellore Urban' },
          { code: 'AP-NEL-02', name: 'Kavali' },
          { code: 'AP-NEL-03', name: 'Kandukur' },
          { code: 'AP-NEL-04', name: 'Atmakur' },
        ],
      },
      {
        code: 'AP-PRA',
        name: 'Prakasam',
        subDistricts: [
          { code: 'AP-PRA-01', name: 'Ongole' },
          { code: 'AP-PRA-02', name: 'Markapur' },
          { code: 'AP-PRA-03', name: 'Giddalur' },
        ],
      },
      {
        code: 'AP-KAD',
        name: 'YSR Kadapa',
        subDistricts: [
          { code: 'AP-KAD-01', name: 'Kadapa' },
          { code: 'AP-KAD-02', name: 'Proddatur' },
          { code: 'AP-KAD-03', name: 'Pulivendula' },
          { code: 'AP-KAD-04', name: 'Jammalamadugu' },
        ],
      },
    ],
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    type: 'STATE',
    subDistrictLabel: 'Revenue Circle',
    districts: [
      {
        code: 'AR-PAP',
        name: 'Papum Pare',
        subDistricts: [
          { code: 'AR-PAP-01', name: 'Itanagar' },
          { code: 'AR-PAP-02', name: 'Naharlagun' },
          { code: 'AR-PAP-03', name: 'Doimukh' },
          { code: 'AR-PAP-04', name: 'Sagalee' },
        ],
      },
      {
        code: 'AR-TAW',
        name: 'Tawang',
        subDistricts: [
          { code: 'AR-TAW-01', name: 'Tawang' },
          { code: 'AR-TAW-02', name: 'Jang' },
          { code: 'AR-TAW-03', name: 'Lumla' },
        ],
      },
      {
        code: 'AR-WKA',
        name: 'West Kameng',
        subDistricts: [
          { code: 'AR-WKA-01', name: 'Bomdila' },
          { code: 'AR-WKA-02', name: 'Rupa' },
          { code: 'AR-WKA-03', name: 'Dirang' },
        ],
      },
      {
        code: 'AR-CHA',
        name: 'Changlang',
        subDistricts: [
          { code: 'AR-CHA-01', name: 'Changlang' },
          { code: 'AR-CHA-02', name: 'Miao' },
          { code: 'AR-CHA-03', name: 'Jairampur' },
        ],
      },
    ],
  },
  {
    code: 'AS',
    name: 'Assam',
    type: 'STATE',
    subDistrictLabel: 'Revenue Circle',
    districts: [
      {
        code: 'AS-KAM',
        name: 'Kamrup Metropolitan',
        subDistricts: [
          { code: 'AS-KAM-01', name: 'Guwahati' },
          { code: 'AS-KAM-02', name: 'Dispur' },
          { code: 'AS-KAM-03', name: 'Sonapur' },
          { code: 'AS-KAM-04', name: 'Azara' },
        ],
      },
      {
        code: 'AS-JOR',
        name: 'Jorhat',
        subDistricts: [
          { code: 'AS-JOR-01', name: 'Jorhat East' },
          { code: 'AS-JOR-02', name: 'Jorhat West' },
          { code: 'AS-JOR-03', name: 'Titabar' },
          { code: 'AS-JOR-04', name: 'Teok' },
        ],
      },
      {
        code: 'AS-DIB',
        name: 'Dibrugarh',
        subDistricts: [
          { code: 'AS-DIB-01', name: 'Dibrugarh East' },
          { code: 'AS-DIB-02', name: 'Dibrugarh West' },
          { code: 'AS-DIB-03', name: 'Chabua' },
          { code: 'AS-DIB-04', name: 'Naharkatiya' },
        ],
      },
      {
        code: 'AS-CAH',
        name: 'Cachar',
        subDistricts: [
          { code: 'AS-CAH-01', name: 'Silchar' },
          { code: 'AS-CAH-02', name: 'Sonai' },
          { code: 'AS-CAH-03', name: 'Lakhipur' },
        ],
      },
      {
        code: 'AS-SON',
        name: 'Sonitpur',
        subDistricts: [
          { code: 'AS-SON-01', name: 'Tezpur' },
          { code: 'AS-SON-02', name: 'Dhekiajuli' },
          { code: 'AS-SON-03', name: 'Naduar' },
        ],
      },
      {
        code: 'AS-NAG',
        name: 'Nagaon',
        subDistricts: [
          { code: 'AS-NAG-01', name: 'Nagaon' },
          { code: 'AS-NAG-02', name: 'Raha' },
          { code: 'AS-NAG-03', name: 'Kaliabor' },
        ],
      },
    ],
  },
  {
    code: 'BR',
    name: 'Bihar',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'BR-PAT',
        name: 'Patna',
        subDistricts: [
          { code: 'BR-PAT-01', name: 'Patna Sadar' },
          { code: 'BR-PAT-02', name: 'Danapur' },
          { code: 'BR-PAT-03', name: 'Barh' },
          { code: 'BR-PAT-04', name: 'Masaurhi' },
          { code: 'BR-PAT-05', name: 'Paliganj' },
          { code: 'BR-PAT-06', name: 'Bikram' },
          { code: 'BR-PAT-07', name: 'Fatuha' },
        ],
      },
      {
        code: 'BR-SAM',
        name: 'Samastipur',
        subDistricts: [
          { code: 'BR-SAM-01', name: 'Samastipur Sadar' },
          { code: 'BR-SAM-02', name: 'Pusa' },
          { code: 'BR-SAM-03', name: 'Dalsinghsarai' },
          { code: 'BR-SAM-04', name: 'Rosera' },
          { code: 'BR-SAM-05', name: 'Kalyanpur' },
        ],
      },
      {
        code: 'BR-GAY',
        name: 'Gaya',
        subDistricts: [
          { code: 'BR-GAY-01', name: 'Gaya Sadar' },
          { code: 'BR-GAY-02', name: 'Bodh Gaya' },
          { code: 'BR-GAY-03', name: 'Tekari' },
          { code: 'BR-GAY-04', name: 'Sherghati' },
        ],
      },
      {
        code: 'BR-MUZ',
        name: 'Muzaffarpur',
        subDistricts: [
          { code: 'BR-MUZ-01', name: 'Muzaffarpur Sadar' },
          { code: 'BR-MUZ-02', name: 'Kanti' },
          { code: 'BR-MUZ-03', name: 'Motipur' },
          { code: 'BR-MUZ-04', name: 'Sakra' },
        ],
      },
      {
        code: 'BR-BHA',
        name: 'Bhagalpur',
        subDistricts: [
          { code: 'BR-BHA-01', name: 'Bhagalpur Sadar' },
          { code: 'BR-BHA-02', name: 'Kahalgaon' },
          { code: 'BR-BHA-03', name: 'Naugachhia' },
          { code: 'BR-BHA-04', name: 'Sultanganj' },
        ],
      },
      {
        code: 'BR-PUR',
        name: 'Purnia',
        subDistricts: [
          { code: 'BR-PUR-01', name: 'Purnia Sadar' },
          { code: 'BR-PUR-02', name: 'Banmankhi' },
          { code: 'BR-PUR-03', name: 'Dhamdaha' },
          { code: 'BR-PUR-04', name: 'Kasba' },
        ],
      },
      {
        code: 'BR-NAL',
        name: 'Nalanda',
        subDistricts: [
          { code: 'BR-NAL-01', name: 'Bihar Sharif' },
          { code: 'BR-NAL-02', name: 'Rajgir' },
          { code: 'BR-NAL-03', name: 'Hilsa' },
          { code: 'BR-NAL-04', name: 'Islampur' },
        ],
      },
    ],
  },
  {
    code: 'CG',
    name: 'Chhattisgarh',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'CG-RAI',
        name: 'Raipur',
        subDistricts: [
          { code: 'CG-RAI-01', name: 'Raipur' },
          { code: 'CG-RAI-02', name: 'Arang' },
          { code: 'CG-RAI-03', name: 'Abhanpur' },
          { code: 'CG-RAI-04', name: 'Tilda' },
        ],
      },
      {
        code: 'CG-DUR',
        name: 'Durg',
        subDistricts: [
          { code: 'CG-DUR-01', name: 'Durg' },
          { code: 'CG-DUR-02', name: 'Bhilai' },
          { code: 'CG-DUR-03', name: 'Patan' },
          { code: 'CG-DUR-04', name: 'Dhamdha' },
        ],
      },
      {
        code: 'CG-BIL',
        name: 'Bilaspur',
        subDistricts: [
          { code: 'CG-BIL-01', name: 'Bilaspur' },
          { code: 'CG-BIL-02', name: 'Kota' },
          { code: 'CG-BIL-03', name: 'Takhatpur' },
          { code: 'CG-BIL-04', name: 'Masturi' },
        ],
      },
      {
        code: 'CG-RAJ',
        name: 'Rajnandgaon',
        subDistricts: [
          { code: 'CG-RAJ-01', name: 'Rajnandgaon' },
          { code: 'CG-RAJ-02', name: 'Dongargaon' },
          { code: 'CG-RAJ-03', name: 'Dongargarh' },
        ],
      },
      {
        code: 'CG-BAS',
        name: 'Bastar',
        subDistricts: [
          { code: 'CG-BAS-01', name: 'Jagdalpur' },
          { code: 'CG-BAS-02', name: 'Bastanar' },
          { code: 'CG-BAS-03', name: 'Tokapal' },
        ],
      },
    ],
  },
  {
    code: 'GA',
    name: 'Goa',
    type: 'STATE',
    subDistrictLabel: 'Taluka',
    districts: [
      {
        code: 'GA-NG',
        name: 'North Goa',
        subDistricts: [
          { code: 'GA-NG-01', name: 'Tiswadi (Panaji)' },
          { code: 'GA-NG-02', name: 'Bardez (Mapusa)' },
          { code: 'GA-NG-03', name: 'Pernem' },
          { code: 'GA-NG-04', name: 'Bicholim' },
          { code: 'GA-NG-05', name: 'Sattari' },
        ],
      },
      {
        code: 'GA-SG',
        name: 'South Goa',
        subDistricts: [
          { code: 'GA-SG-01', name: 'Salcete (Margao)' },
          { code: 'GA-SG-02', name: 'Mormugao (Vasco)' },
          { code: 'GA-SG-03', name: 'Ponda' },
          { code: 'GA-SG-04', name: 'Quepem' },
          { code: 'GA-SG-05', name: 'Canacona' },
        ],
      },
    ],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    type: 'STATE',
    subDistrictLabel: 'Taluka',
    districts: [
      {
        code: 'GJ-AHM',
        name: 'Ahmedabad',
        subDistricts: [
          { code: 'GJ-AHM-01', name: 'Ahmedabad City' },
          { code: 'GJ-AHM-02', name: 'Daskroi' },
          { code: 'GJ-AHM-03', name: 'Sanand' },
          { code: 'GJ-AHM-04', name: 'Dholka' },
          { code: 'GJ-AHM-05', name: 'Viramgam' },
        ],
      },
      {
        code: 'GJ-SUR',
        name: 'Surat',
        subDistricts: [
          { code: 'GJ-SUR-01', name: 'Surat City' },
          { code: 'GJ-SUR-02', name: 'Chorasi' },
          { code: 'GJ-SUR-03', name: 'Bardoli' },
          { code: 'GJ-SUR-04', name: 'Olpad' },
          { code: 'GJ-SUR-05', name: 'Kamrej' },
        ],
      },
      {
        code: 'GJ-VAD',
        name: 'Vadodara',
        subDistricts: [
          { code: 'GJ-VAD-01', name: 'Vadodara City' },
          { code: 'GJ-VAD-02', name: 'Vadodara Rural' },
          { code: 'GJ-VAD-03', name: 'Padra' },
          { code: 'GJ-VAD-04', name: 'Savli' },
          { code: 'GJ-VAD-05', name: 'Karjan' },
        ],
      },
      {
        code: 'GJ-RAJ',
        name: 'Rajkot',
        subDistricts: [
          { code: 'GJ-RAJ-01', name: 'Rajkot' },
          { code: 'GJ-RAJ-02', name: 'Gondal' },
          { code: 'GJ-RAJ-03', name: 'Jetpur' },
          { code: 'GJ-RAJ-04', name: 'Dhoraji' },
        ],
      },
      {
        code: 'GJ-KUT',
        name: 'Kutch',
        subDistricts: [
          { code: 'GJ-KUT-01', name: 'Bhuj' },
          { code: 'GJ-KUT-02', name: 'Anjar' },
          { code: 'GJ-KUT-03', name: 'Mandvi' },
          { code: 'GJ-KUT-04', name: 'Gandhidham' },
          { code: 'GJ-KUT-05', name: 'Mundra' },
        ],
      },
      {
        code: 'GJ-BAN',
        name: 'Banaskantha',
        subDistricts: [
          { code: 'GJ-BAN-01', name: 'Palanpur' },
          { code: 'GJ-BAN-02', name: 'Deesa' },
          { code: 'GJ-BAN-03', name: 'Dhanera' },
          { code: 'GJ-BAN-04', name: 'Tharad' },
        ],
      },
      {
        code: 'GJ-JUN',
        name: 'Junagadh',
        subDistricts: [
          { code: 'GJ-JUN-01', name: 'Junagadh City' },
          { code: 'GJ-JUN-02', name: 'Keshod' },
          { code: 'GJ-JUN-03', name: 'Manavadar' },
          { code: 'GJ-JUN-04', name: 'Visavadar' },
        ],
      },
    ],
  },
  {
    code: 'HR',
    name: 'Haryana',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'HR-KAR',
        name: 'Karnal',
        subDistricts: [
          { code: 'HR-KAR-01', name: 'Karnal' },
          { code: 'HR-KAR-02', name: 'Indri' },
          { code: 'HR-KAR-03', name: 'Assandh' },
          { code: 'HR-KAR-04', name: 'Gharaunda' },
          { code: 'HR-KAR-05', name: 'Nilokheri' },
        ],
      },
      {
        code: 'HR-KUR',
        name: 'Kurukshetra',
        subDistricts: [
          { code: 'HR-KUR-01', name: 'Thanesar' },
          { code: 'HR-KUR-02', name: 'Pehowa' },
          { code: 'HR-KUR-03', name: 'Shahbad' },
          { code: 'HR-KUR-04', name: 'Ladwa' },
        ],
      },
      {
        code: 'HR-AMB',
        name: 'Ambala',
        subDistricts: [
          { code: 'HR-AMB-01', name: 'Ambala' },
          { code: 'HR-AMB-02', name: 'Barara' },
          { code: 'HR-AMB-03', name: 'Naraingarh' },
        ],
      },
      {
        code: 'HR-HIS',
        name: 'Hisar',
        subDistricts: [
          { code: 'HR-HIS-01', name: 'Hisar' },
          { code: 'HR-HIS-02', name: 'Hansi' },
          { code: 'HR-HIS-03', name: 'Narnaund' },
          { code: 'HR-HIS-04', name: 'Barwala' },
        ],
      },
      {
        code: 'HR-ROH',
        name: 'Rohtak',
        subDistricts: [
          { code: 'HR-ROH-01', name: 'Rohtak' },
          { code: 'HR-ROH-02', name: 'Meham' },
          { code: 'HR-ROH-03', name: 'Sampla' },
        ],
      },
      {
        code: 'HR-PAN',
        name: 'Panipat',
        subDistricts: [
          { code: 'HR-PAN-01', name: 'Panipat' },
          { code: 'HR-PAN-02', name: 'Samalkha' },
          { code: 'HR-PAN-03', name: 'Israna' },
          { code: 'HR-PAN-04', name: 'Bapoli' },
        ],
      },
      {
        code: 'HR-GUR',
        name: 'Gurugram',
        subDistricts: [
          { code: 'HR-GUR-01', name: 'Gurugram' },
          { code: 'HR-GUR-02', name: 'Sohna' },
          { code: 'HR-GUR-03', name: 'Pataudi' },
          { code: 'HR-GUR-04', name: 'Badshahpur' },
        ],
      },
      {
        code: 'HR-FAR',
        name: 'Faridabad',
        subDistricts: [
          { code: 'HR-FAR-01', name: 'Faridabad' },
          { code: 'HR-FAR-02', name: 'Ballabgarh' },
          { code: 'HR-FAR-03', name: 'Badkhal' },
        ],
      },
      {
        code: 'HR-SON',
        name: 'Sonipat',
        subDistricts: [
          { code: 'HR-SON-01', name: 'Sonipat' },
          { code: 'HR-SON-02', name: 'Gohana' },
          { code: 'HR-SON-03', name: 'Ganaur' },
          { code: 'HR-SON-04', name: 'Kharkhoda' },
        ],
      },
    ],
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'HP-SHI',
        name: 'Shimla',
        subDistricts: [
          { code: 'HP-SHI-01', name: 'Shimla Urban' },
          { code: 'HP-SHI-02', name: 'Shimla Rural' },
          { code: 'HP-SHI-03', name: 'Theog' },
          { code: 'HP-SHI-04', name: 'Rampur' },
          { code: 'HP-SHI-05', name: 'Rohru' },
          { code: 'HP-SHI-06', name: 'Kotkhai' },
        ],
      },
      {
        code: 'HP-KUL',
        name: 'Kullu',
        subDistricts: [
          { code: 'HP-KUL-01', name: 'Kullu' },
          { code: 'HP-KUL-02', name: 'Manali' },
          { code: 'HP-KUL-03', name: 'Banjar' },
          { code: 'HP-KUL-04', name: 'Anni' },
        ],
      },
      {
        code: 'HP-MAN',
        name: 'Mandi',
        subDistricts: [
          { code: 'HP-MAN-01', name: 'Mandi Sadar' },
          { code: 'HP-MAN-02', name: 'Sundernagar' },
          { code: 'HP-MAN-03', name: 'Sarkaghat' },
          { code: 'HP-MAN-04', name: 'Jogindernagar' },
        ],
      },
      {
        code: 'HP-KAN',
        name: 'Kangra',
        subDistricts: [
          { code: 'HP-KAN-01', name: 'Dharamshala' },
          { code: 'HP-KAN-02', name: 'Kangra' },
          { code: 'HP-KAN-03', name: 'Palampur' },
          { code: 'HP-KAN-04', name: 'Nurpur' },
          { code: 'HP-KAN-05', name: 'Dehra' },
        ],
      },
      {
        code: 'HP-SOL',
        name: 'Solan',
        subDistricts: [
          { code: 'HP-SOL-01', name: 'Solan' },
          { code: 'HP-SOL-02', name: 'Kasauli' },
          { code: 'HP-SOL-03', name: 'Nalagarh' },
          { code: 'HP-SOL-04', name: 'Arki' },
        ],
      },
    ],
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'JH-RAN',
        name: 'Ranchi',
        subDistricts: [
          { code: 'JH-RAN-01', name: 'Ranchi Sadar' },
          { code: 'JH-RAN-02', name: 'Kanke' },
          { code: 'JH-RAN-03', name: 'Namkum' },
          { code: 'JH-RAN-04', name: 'Bundu' },
          { code: 'JH-RAN-05', name: 'Mandar' },
        ],
      },
      {
        code: 'JH-EAS',
        name: 'East Singhbhum (Jamshedpur)',
        subDistricts: [
          { code: 'JH-EAS-01', name: 'Jamshedpur (Golmuri)' },
          { code: 'JH-EAS-02', name: 'Ghatshila' },
          { code: 'JH-EAS-03', name: 'Potka' },
          { code: 'JH-EAS-04', name: 'Baharagora' },
        ],
      },
      {
        code: 'JH-DHA',
        name: 'Dhanbad',
        subDistricts: [
          { code: 'JH-DHA-01', name: 'Dhanbad' },
          { code: 'JH-DHA-02', name: 'Jharia' },
          { code: 'JH-DHA-03', name: 'Baghmara' },
          { code: 'JH-DHA-04', name: 'Nirsa' },
        ],
      },
      {
        code: 'JH-BOK',
        name: 'Bokaro',
        subDistricts: [
          { code: 'JH-BOK-01', name: 'Chas' },
          { code: 'JH-BOK-02', name: 'Bermo' },
          { code: 'JH-BOK-03', name: 'Gomia' },
          { code: 'JH-BOK-04', name: 'Chandankiyari' },
        ],
      },
      {
        code: 'JH-HAZ',
        name: 'Hazaribagh',
        subDistricts: [
          { code: 'JH-HAZ-01', name: 'Hazaribagh Sadar' },
          { code: 'JH-HAZ-02', name: 'Barhi' },
          { code: 'JH-HAZ-03', name: 'Barkagaon' },
        ],
      },
    ],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    type: 'STATE',
    subDistrictLabel: 'Taluk',
    districts: [
      {
        code: 'KA-BNU',
        name: 'Bengaluru Urban',
        subDistricts: [
          { code: 'KA-BNU-01', name: 'Bengaluru North' },
          { code: 'KA-BNU-02', name: 'Bengaluru South' },
          { code: 'KA-BNU-03', name: 'Bengaluru East' },
          { code: 'KA-BNU-04', name: 'Anekal' },
          { code: 'KA-BNU-05', name: 'Yelahanka' },
        ],
      },
      {
        code: 'KA-BNR',
        name: 'Bengaluru Rural',
        subDistricts: [
          { code: 'KA-BNR-01', name: 'Devanahalli' },
          { code: 'KA-BNR-02', name: 'Doddaballapura' },
          { code: 'KA-BNR-03', name: 'Hosakote' },
          { code: 'KA-BNR-04', name: 'Nelamangala' },
        ],
      },
      {
        code: 'KA-MYS',
        name: 'Mysuru',
        subDistricts: [
          { code: 'KA-MYS-01', name: 'Mysuru' },
          { code: 'KA-MYS-02', name: 'Nanjangud' },
          { code: 'KA-MYS-03', name: 'Hunsur' },
          { code: 'KA-MYS-04', name: 'T. Narasipura' },
          { code: 'KA-MYS-05', name: 'Heggadadevankote' },
        ],
      },
      {
        code: 'KA-BEL',
        name: 'Belagavi',
        subDistricts: [
          { code: 'KA-BEL-01', name: 'Belagavi' },
          { code: 'KA-BEL-02', name: 'Gokak' },
          { code: 'KA-BEL-03', name: 'Chikkodi' },
          { code: 'KA-BEL-04', name: 'Bailhongal' },
          { code: 'KA-BEL-05', name: 'Athani' },
        ],
      },
      {
        code: 'KA-DHA',
        name: 'Dharwad',
        subDistricts: [
          { code: 'KA-DHA-01', name: 'Dharwad' },
          { code: 'KA-DHA-02', name: 'Hubballi Urban' },
          { code: 'KA-DHA-03', name: 'Hubballi Rural' },
          { code: 'KA-DHA-04', name: 'Kundgol' },
          { code: 'KA-DHA-05', name: 'Navalgund' },
        ],
      },
      {
        code: 'KA-DKN',
        name: 'Dakshina Kannada',
        subDistricts: [
          { code: 'KA-DKN-01', name: 'Mangaluru' },
          { code: 'KA-DKN-02', name: 'Bantwal' },
          { code: 'KA-DKN-03', name: 'Puttur' },
          { code: 'KA-DKN-04', name: 'Belthangady' },
          { code: 'KA-DKN-05', name: 'Sullia' },
        ],
      },
      {
        code: 'KA-UDP',
        name: 'Udupi',
        subDistricts: [
          { code: 'KA-UDP-01', name: 'Udupi' },
          { code: 'KA-UDP-02', name: 'Kundapura' },
          { code: 'KA-UDP-03', name: 'Karkala' },
          { code: 'KA-UDP-04', name: 'Kaup' },
          { code: 'KA-UDP-05', name: 'Brahmavara' },
        ],
      },
      {
        code: 'KA-TUM',
        name: 'Tumakuru',
        subDistricts: [
          { code: 'KA-TUM-01', name: 'Tumakuru' },
          { code: 'KA-TUM-02', name: 'Tiptur' },
          { code: 'KA-TUM-03', name: 'Kunigal' },
          { code: 'KA-TUM-04', name: 'Sira' },
          { code: 'KA-TUM-05', name: 'Madhugiri' },
        ],
      },
    ],
  },
  {
    code: 'KL',
    name: 'Kerala',
    type: 'STATE',
    subDistrictLabel: 'Taluk',
    districts: [
      {
        code: 'KL-TVM',
        name: 'Thiruvananthapuram',
        subDistricts: [
          { code: 'KL-TVM-01', name: 'Thiruvananthapuram' },
          { code: 'KL-TVM-02', name: 'Neyyattinkara' },
          { code: 'KL-TVM-03', name: 'Nedumangad' },
          { code: 'KL-TVM-04', name: 'Chirayinkeezhu' },
          { code: 'KL-TVM-05', name: 'Kattakada' },
          { code: 'KL-TVM-06', name: 'Varkala' },
        ],
      },
      {
        code: 'KL-EKM',
        name: 'Ernakulam (Kochi)',
        subDistricts: [
          { code: 'KL-EKM-01', name: 'Kanayannur (Ernakulam)' },
          { code: 'KL-EKM-02', name: 'Kochi' },
          { code: 'KL-EKM-03', name: 'Aluva' },
          { code: 'KL-EKM-04', name: 'Paravur' },
          { code: 'KL-EKM-05', name: 'Kunnathunad' },
          { code: 'KL-EKM-06', name: 'Muvattupuzha' },
        ],
      },
      {
        code: 'KL-KKD',
        name: 'Kozhikode',
        subDistricts: [
          { code: 'KL-KKD-01', name: 'Kozhikode' },
          { code: 'KL-KKD-02', name: 'Vadakara' },
          { code: 'KL-KKD-03', name: 'Koyilandy' },
          { code: 'KL-KKD-04', name: 'Thamarassery' },
        ],
      },
      {
        code: 'KL-TSR',
        name: 'Thrissur',
        subDistricts: [
          { code: 'KL-TSR-01', name: 'Thrissur' },
          { code: 'KL-TSR-02', name: 'Mukundapuram' },
          { code: 'KL-TSR-03', name: 'Chavakkad' },
          { code: 'KL-TSR-04', name: 'Kodungallur' },
          { code: 'KL-TSR-05', name: 'Thalapilly' },
        ],
      },
      {
        code: 'KL-KOL',
        name: 'Kollam',
        subDistricts: [
          { code: 'KL-KOL-01', name: 'Kollam' },
          { code: 'KL-KOL-02', name: 'Karunagappally' },
          { code: 'KL-KOL-03', name: 'Kottarakkara' },
          { code: 'KL-KOL-04', name: 'Kunnathur' },
          { code: 'KL-KOL-05', name: 'Pathanapuram' },
        ],
      },
      {
        code: 'KL-ALP',
        name: 'Alappuzha',
        subDistricts: [
          { code: 'KL-ALP-01', name: 'Ambalapuzha' },
          { code: 'KL-ALP-02', name: 'Cherthala' },
          { code: 'KL-ALP-03', name: 'Karthikappally' },
          { code: 'KL-ALP-04', name: 'Kuttanad' },
          { code: 'KL-ALP-05', name: 'Mavelikkara' },
        ],
      },
    ],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'MP-IND',
        name: 'Indore',
        subDistricts: [
          { code: 'MP-IND-01', name: 'Indore' },
          { code: 'MP-IND-02', name: 'Sanwer' },
          { code: 'MP-IND-03', name: 'Depalpur' },
          { code: 'MP-IND-04', name: 'Mhow (Dr. Ambedkar Nagar)' },
          { code: 'MP-IND-05', name: 'Hatod' },
          { code: 'MP-IND-06', name: 'Rau' },
          { code: 'MP-IND-07', name: 'Juni Indore' },
        ],
      },
      {
        code: 'MP-BHO',
        name: 'Bhopal',
        subDistricts: [
          { code: 'MP-BHO-01', name: 'Huzur' },
          { code: 'MP-BHO-02', name: 'Berasia' },
          { code: 'MP-BHO-03', name: 'Kolar' },
          { code: 'MP-BHO-04', name: 'Govindpura' },
        ],
      },
      {
        code: 'MP-UJJ',
        name: 'Ujjain',
        subDistricts: [
          { code: 'MP-UJJ-01', name: 'Ujjain' },
          { code: 'MP-UJJ-02', name: 'Badnagar' },
          { code: 'MP-UJJ-03', name: 'Mahidpur' },
          { code: 'MP-UJJ-04', name: 'Tarana' },
          { code: 'MP-UJJ-05', name: 'Nagda' },
          { code: 'MP-UJJ-06', name: 'Ghatiya' },
          { code: 'MP-UJJ-07', name: 'Khachrod' },
        ],
      },
      {
        code: 'MP-JAB',
        name: 'Jabalpur',
        subDistricts: [
          { code: 'MP-JAB-01', name: 'Jabalpur' },
          { code: 'MP-JAB-02', name: 'Patan' },
          { code: 'MP-JAB-03', name: 'Sihora' },
          { code: 'MP-JAB-04', name: 'Panagar' },
          { code: 'MP-JAB-05', name: 'Kundam' },
        ],
      },
      {
        code: 'MP-GWA',
        name: 'Gwalior',
        subDistricts: [
          { code: 'MP-GWA-01', name: 'Gwalior' },
          { code: 'MP-GWA-02', name: 'Dabra' },
          { code: 'MP-GWA-03', name: 'Bhitarwar' },
          { code: 'MP-GWA-04', name: 'Chinour' },
        ],
      },
      {
        code: 'MP-SAG',
        name: 'Sagar',
        subDistricts: [
          { code: 'MP-SAG-01', name: 'Sagar' },
          { code: 'MP-SAG-02', name: 'Khurai' },
          { code: 'MP-SAG-03', name: 'Bina' },
          { code: 'MP-SAG-04', name: 'Banda' },
          { code: 'MP-SAG-05', name: 'Rehli' },
          { code: 'MP-SAG-06', name: 'Deori' },
        ],
      },
      {
        code: 'MP-DHW',
        name: 'Dewas',
        subDistricts: [
          { code: 'MP-DHW-01', name: 'Dewas' },
          { code: 'MP-DHW-02', name: 'Sonkatch' },
          { code: 'MP-DHW-03', name: 'Tonk Khurd' },
          { code: 'MP-DHW-04', name: 'Bagli' },
          { code: 'MP-DHW-05', name: 'Kannod' },
          { code: 'MP-DHW-06', name: 'Khategaon' },
        ],
      },
      {
        code: 'MP-DHR',
        name: 'Dhar',
        subDistricts: [
          { code: 'MP-DHR-01', name: 'Dhar' },
          { code: 'MP-DHR-02', name: 'Badnawar' },
          { code: 'MP-DHR-03', name: 'Sardarpur' },
          { code: 'MP-DHR-04', name: 'Kukshi' },
          { code: 'MP-DHR-05', name: 'Manawar' },
        ],
      },
      {
        code: 'MP-VID',
        name: 'Vidisha',
        subDistricts: [
          { code: 'MP-VID-01', name: 'Vidisha' },
          { code: 'MP-VID-02', name: 'Basoda (Ganj Basoda)' },
          { code: 'MP-VID-03', name: 'Sironj' },
          { code: 'MP-VID-04', name: 'Kurwai' },
          { code: 'MP-VID-05', name: 'Lateri' },
          { code: 'MP-VID-06', name: 'Nateran' },
        ],
      },
      {
        code: 'MP-SEH',
        name: 'Sehore',
        subDistricts: [
          { code: 'MP-SEH-01', name: 'Sehore' },
          { code: 'MP-SEH-02', name: 'Ashta' },
          { code: 'MP-SEH-03', name: 'Ichhawar' },
          { code: 'MP-SEH-04', name: 'Budhni' },
          { code: 'MP-SEH-05', name: 'Nasrullaganj (Bhairunda)' },
        ],
      },
      {
        code: 'MP-REW',
        name: 'Rewa',
        subDistricts: [
          { code: 'MP-REW-01', name: 'Huzur (Rewa)' },
          { code: 'MP-REW-02', name: 'Mauganj' },
          { code: 'MP-REW-03', name: 'Teonthar' },
          { code: 'MP-REW-04', name: 'Hanumana' },
          { code: 'MP-REW-05', name: 'Semariya' },
        ],
      },
      {
        code: 'MP-SAT',
        name: 'Satna',
        subDistricts: [
          { code: 'MP-SAT-01', name: 'Raghurajnagar (Satna)' },
          { code: 'MP-SAT-02', name: 'Maihar' },
          { code: 'MP-SAT-03', name: 'Nagod' },
          { code: 'MP-SAT-04', name: 'Amarpatan' },
          { code: 'MP-SAT-05', name: 'Rampur Baghelan' },
        ],
      },
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    type: 'STATE',
    subDistrictLabel: 'Taluka',
    districts: [
      {
        code: 'MH-PUN',
        name: 'Pune',
        subDistricts: [
          { code: 'MH-PUN-01', name: 'Pune City' },
          { code: 'MH-PUN-02', name: 'Haveli' },
          { code: 'MH-PUN-03', name: 'Baramati' },
          { code: 'MH-PUN-04', name: 'Junnar' },
          { code: 'MH-PUN-05', name: 'Shirur' },
          { code: 'MH-PUN-06', name: 'Khed' },
          { code: 'MH-PUN-07', name: 'Maval' },
          { code: 'MH-PUN-08', name: 'Daund' },
          { code: 'MH-PUN-09', name: 'Indapur' },
        ],
      },
      {
        code: 'MH-MUM',
        name: 'Mumbai City',
        subDistricts: [
          { code: 'MH-MUM-01', name: 'Mumbai City' },
        ],
      },
      {
        code: 'MH-MSU',
        name: 'Mumbai Suburban',
        subDistricts: [
          { code: 'MH-MSU-01', name: 'Andheri' },
          { code: 'MH-MSU-02', name: 'Borivali' },
          { code: 'MH-MSU-03', name: 'Kurla' },
        ],
      },
      {
        code: 'MH-THA',
        name: 'Thane',
        subDistricts: [
          { code: 'MH-THA-01', name: 'Thane' },
          { code: 'MH-THA-02', name: 'Kalyan' },
          { code: 'MH-THA-03', name: 'Bhiwandi' },
          { code: 'MH-THA-04', name: 'Ulhasnagar' },
          { code: 'MH-THA-05', name: 'Ambarnath' },
          { code: 'MH-THA-06', name: 'Murbad' },
          { code: 'MH-THA-07', name: 'Shahapur' },
        ],
      },
      {
        code: 'MH-NAS',
        name: 'Nashik',
        subDistricts: [
          { code: 'MH-NAS-01', name: 'Nashik' },
          { code: 'MH-NAS-02', name: 'Malegaon' },
          { code: 'MH-NAS-03', name: 'Niphad' },
          { code: 'MH-NAS-04', name: 'Sinnar' },
          { code: 'MH-NAS-05', name: 'Baglan (Satana)' },
          { code: 'MH-NAS-06', name: 'Yeola' },
        ],
      },
      {
        code: 'MH-NAG',
        name: 'Nagpur',
        subDistricts: [
          { code: 'MH-NAG-01', name: 'Nagpur Urban' },
          { code: 'MH-NAG-02', name: 'Nagpur Rural' },
          { code: 'MH-NAG-03', name: 'Kamptee' },
          { code: 'MH-NAG-04', name: 'Katol' },
          { code: 'MH-NAG-05', name: 'Ramtek' },
          { code: 'MH-NAG-06', name: 'Umred' },
        ],
      },
      {
        code: 'MH-AHM',
        name: 'Ahmednagar (Ahilyanagar)',
        subDistricts: [
          { code: 'MH-AHM-01', name: 'Nagar' },
          { code: 'MH-AHM-02', name: 'Sangamner' },
          { code: 'MH-AHM-03', name: 'Shirdi (Rahata)' },
          { code: 'MH-AHM-04', name: 'Shrirampur' },
          { code: 'MH-AHM-05', name: 'Kopargaon' },
          { code: 'MH-AHM-06', name: 'Nevasa' },
          { code: 'MH-AHM-07', name: 'Shevgaon' },
        ],
      },
      {
        code: 'MH-SOL',
        name: 'Solapur',
        subDistricts: [
          { code: 'MH-SOL-01', name: 'Solapur North' },
          { code: 'MH-SOL-02', name: 'Solapur South' },
          { code: 'MH-SOL-03', name: 'Barshi' },
          { code: 'MH-SOL-04', name: 'Pandharpur' },
          { code: 'MH-SOL-05', name: 'Sangola' },
          { code: 'MH-SOL-06', name: 'Karmala' },
        ],
      },
      {
        code: 'MH-AUR',
        name: 'Chhatrapati Sambhajinagar (Aurangabad)',
        subDistricts: [
          { code: 'MH-AUR-01', name: 'Aurangabad' },
          { code: 'MH-AUR-02', name: 'Gangapur' },
          { code: 'MH-AUR-03', name: 'Paithan' },
          { code: 'MH-AUR-04', name: 'Vaijapur' },
          { code: 'MH-AUR-05', name: 'Kannad' },
          { code: 'MH-AUR-06', name: 'Sillod' },
        ],
      },
      {
        code: 'MH-KOL',
        name: 'Kolhapur',
        subDistricts: [
          { code: 'MH-KOL-01', name: 'Karvir' },
          { code: 'MH-KOL-02', name: 'Hatkanangle' },
          { code: 'MH-KOL-03', name: 'Shirol' },
          { code: 'MH-KOL-04', name: 'Kagal' },
          { code: 'MH-KOL-05', name: 'Radhanagari' },
        ],
      },
      {
        code: 'MH-RAT',
        name: 'Ratnagiri',
        subDistricts: [
          { code: 'MH-RAT-01', name: 'Ratnagiri' },
          { code: 'MH-RAT-02', name: 'Chiplun' },
          { code: 'MH-RAT-03', name: 'Khed' },
          { code: 'MH-RAT-04', name: 'Dapoli' },
          { code: 'MH-RAT-05', name: 'Rajapur' },
        ],
      },
    ],
  },
  {
    code: 'MN',
    name: 'Manipur',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'MN-IME',
        name: 'Imphal East',
        subDistricts: [
          { code: 'MN-IME-01', name: 'Porompat' },
          { code: 'MN-IME-02', name: 'Keirao Bitra' },
          { code: 'MN-IME-03', name: 'Sawombung' },
        ],
      },
      {
        code: 'MN-IMW',
        name: 'Imphal West',
        subDistricts: [
          { code: 'MN-IMW-01', name: 'Lamphelpat' },
          { code: 'MN-IMW-02', name: 'Patsoi' },
          { code: 'MN-IMW-03', name: 'Wangoi' },
        ],
      },
      {
        code: 'MN-CHU',
        name: 'Churachandpur',
        subDistricts: [
          { code: 'MN-CHU-01', name: 'Churachandpur' },
          { code: 'MN-CHU-02', name: 'Singngat' },
          { code: 'MN-CHU-03', name: 'Thanlon' },
        ],
      },
    ],
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'ML-EKH',
        name: 'East Khasi Hills (Shillong)',
        subDistricts: [
          { code: 'ML-EKH-01', name: 'Mylliem (Shillong)' },
          { code: 'ML-EKH-02', name: 'Mawkynrew' },
          { code: 'ML-EKH-03', name: 'Sohra (Cherrapunji)' },
          { code: 'ML-EKH-04', name: 'Pynursla' },
        ],
      },
      {
        code: 'ML-WGA',
        name: 'West Garo Hills (Tura)',
        subDistricts: [
          { code: 'ML-WGA-01', name: 'Rongram' },
          { code: 'ML-WGA-02', name: 'Dalu' },
          { code: 'ML-WGA-03', name: 'Dadenggre' },
        ],
      },
    ],
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'MZ-AIZ',
        name: 'Aizawl',
        subDistricts: [
          { code: 'MZ-AIZ-01', name: 'Tlangnuam (Aizawl)' },
          { code: 'MZ-AIZ-02', name: 'Darlawn' },
          { code: 'MZ-AIZ-03', name: 'Thingsulthliah' },
        ],
      },
      {
        code: 'MZ-LUN',
        name: 'Lunglei',
        subDistricts: [
          { code: 'MZ-LUN-01', name: 'Lunglei' },
          { code: 'MZ-LUN-02', name: 'Hnahthial' },
        ],
      },
    ],
  },
  {
    code: 'NL',
    name: 'Nagaland',
    type: 'STATE',
    subDistrictLabel: 'Circle',
    districts: [
      {
        code: 'NL-KOH',
        name: 'Kohima',
        subDistricts: [
          { code: 'NL-KOH-01', name: 'Kohima Sadar' },
          { code: 'NL-KOH-02', name: 'Sechu-Zubza' },
          { code: 'NL-KOH-03', name: 'Chiephobozou' },
          { code: 'NL-KOH-04', name: 'Jakhama' },
        ],
      },
      {
        code: 'NL-DIM',
        name: 'Dimapur',
        subDistricts: [
          { code: 'NL-DIM-01', name: 'Dimapur Sadar' },
          { code: 'NL-DIM-02', name: 'Kuhuboto' },
          { code: 'NL-DIM-03', name: 'Medziphema' },
        ],
      },
    ],
  },
  {
    code: 'OD',
    name: 'Odisha',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'OD-KHU',
        name: 'Khurda (Bhubaneswar)',
        subDistricts: [
          { code: 'OD-KHU-01', name: 'Bhubaneswar' },
          { code: 'OD-KHU-02', name: 'Khurda' },
          { code: 'OD-KHU-03', name: 'Jatni' },
          { code: 'OD-KHU-04', name: 'Balianta' },
          { code: 'OD-KHU-05', name: 'Balipatna' },
          { code: 'OD-KHU-06', name: 'Banapur' },
        ],
      },
      {
        code: 'OD-CUT',
        name: 'Cuttack',
        subDistricts: [
          { code: 'OD-CUT-01', name: 'Cuttack Sadar' },
          { code: 'OD-CUT-02', name: 'Athagarh' },
          { code: 'OD-CUT-03', name: 'Banki' },
          { code: 'OD-CUT-04', name: 'Salepur' },
          { code: 'OD-CUT-05', name: 'Choudwar' },
        ],
      },
      {
        code: 'OD-PUR',
        name: 'Puri',
        subDistricts: [
          { code: 'OD-PUR-01', name: 'Puri' },
          { code: 'OD-PUR-02', name: 'Pipili' },
          { code: 'OD-PUR-03', name: 'Nimapara' },
          { code: 'OD-PUR-04', name: 'Konark' },
          { code: 'OD-PUR-05', name: 'Satyabadi' },
        ],
      },
      {
        code: 'OD-SAM',
        name: 'Sambalpur',
        subDistricts: [
          { code: 'OD-SAM-01', name: 'Sambalpur' },
          { code: 'OD-SAM-02', name: 'Rairakhol' },
          { code: 'OD-SAM-03', name: 'Kuchinda' },
        ],
      },
      {
        code: 'OD-GAN',
        name: 'Ganjam',
        subDistricts: [
          { code: 'OD-GAN-01', name: 'Berhampur' },
          { code: 'OD-GAN-02', name: 'Chhatrapur' },
          { code: 'OD-GAN-03', name: 'Bhanjanagar' },
          { code: 'OD-GAN-04', name: 'Aska' },
        ],
      },
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'PB-PAT',
        name: 'Patiala',
        subDistricts: [
          { code: 'PB-PAT-01', name: 'Patiala' },
          { code: 'PB-PAT-02', name: 'Nabha' },
          { code: 'PB-PAT-03', name: 'Rajpura' },
          { code: 'PB-PAT-04', name: 'Samana' },
          { code: 'PB-PAT-05', name: 'Dudhan Sadhan' },
        ],
      },
      {
        code: 'PB-LUD',
        name: 'Ludhiana',
        subDistricts: [
          { code: 'PB-LUD-01', name: 'Ludhiana East' },
          { code: 'PB-LUD-02', name: 'Ludhiana West' },
          { code: 'PB-LUD-03', name: 'Jagraon' },
          { code: 'PB-LUD-04', name: 'Khanna' },
          { code: 'PB-LUD-05', name: 'Samrala' },
          { code: 'PB-LUD-06', name: 'Raikot' },
        ],
      },
      {
        code: 'PB-ASR',
        name: 'Amritsar',
        subDistricts: [
          { code: 'PB-ASR-01', name: 'Amritsar-I' },
          { code: 'PB-ASR-02', name: 'Amritsar-II' },
          { code: 'PB-ASR-03', name: 'Ajnala' },
          { code: 'PB-ASR-04', name: 'Baba Bakala' },
          { code: 'PB-ASR-05', name: 'Majitha' },
        ],
      },
      {
        code: 'PB-JAL',
        name: 'Jalandhar',
        subDistricts: [
          { code: 'PB-JAL-01', name: 'Jalandhar-I' },
          { code: 'PB-JAL-02', name: 'Jalandhar-II' },
          { code: 'PB-JAL-03', name: 'Nakodar' },
          { code: 'PB-JAL-04', name: 'Phillaur' },
          { code: 'PB-JAL-05', name: 'Shahkot' },
        ],
      },
      {
        code: 'PB-BAT',
        name: 'Bathinda',
        subDistricts: [
          { code: 'PB-BAT-01', name: 'Bathinda' },
          { code: 'PB-BAT-02', name: 'Rampura Phul' },
          { code: 'PB-BAT-03', name: 'Talwandi Sabo' },
          { code: 'PB-BAT-04', name: 'Maur' },
        ],
      },
      {
        code: 'PB-SAS',
        name: 'SAS Nagar (Mohali)',
        subDistricts: [
          { code: 'PB-SAS-01', name: 'Mohali' },
          { code: 'PB-SAS-02', name: 'Kharar' },
          { code: 'PB-SAS-03', name: 'Dera Bassi' },
        ],
      },
    ],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'RJ-JOD',
        name: 'Jodhpur',
        subDistricts: [
          { code: 'RJ-JOD-01', name: 'Jodhpur' },
          { code: 'RJ-JOD-02', name: 'Osian' },
          { code: 'RJ-JOD-03', name: 'Bhopalgarh' },
          { code: 'RJ-JOD-04', name: 'Bilara' },
          { code: 'RJ-JOD-05', name: 'Luni' },
          { code: 'RJ-JOD-06', name: 'Phalodi' },
          { code: 'RJ-JOD-07', name: 'Shergarh' },
        ],
      },
      {
        code: 'RJ-JAI',
        name: 'Jaipur',
        subDistricts: [
          { code: 'RJ-JAI-01', name: 'Jaipur' },
          { code: 'RJ-JAI-02', name: 'Amer' },
          { code: 'RJ-JAI-03', name: 'Sanganer' },
          { code: 'RJ-JAI-04', name: 'Chaksu' },
          { code: 'RJ-JAI-05', name: 'Basssi' },
          { code: 'RJ-JAI-06', name: 'Kotputli' },
          { code: 'RJ-JAI-07', name: 'Shahpura' },
        ],
      },
      {
        code: 'RJ-BIK',
        name: 'Bikaner',
        subDistricts: [
          { code: 'RJ-BIK-01', name: 'Bikaner' },
          { code: 'RJ-BIK-02', name: 'Nokha' },
          { code: 'RJ-BIK-03', name: 'Lunkaransar' },
          { code: 'RJ-BIK-04', name: 'Kolayat' },
          { code: 'RJ-BIK-05', name: 'Dungargarh' },
        ],
      },
      {
        code: 'RJ-BAR',
        name: 'Barmer',
        subDistricts: [
          { code: 'RJ-BAR-01', name: 'Barmer' },
          { code: 'RJ-BAR-02', name: 'Balotra' },
          { code: 'RJ-BAR-03', name: 'Baytu' },
          { code: 'RJ-BAR-04', name: 'Gudamalani' },
          { code: 'RJ-BAR-05', name: 'Siwana' },
        ],
      },
      {
        code: 'RJ-JAI-S',
        name: 'Jaisalmer',
        subDistricts: [
          { code: 'RJ-JAI-S-01', name: 'Jaisalmer' },
          { code: 'RJ-JAI-S-02', name: 'Pokaran' },
          { code: 'RJ-JAI-S-03', name: 'Fatehgarh' },
        ],
      },
      {
        code: 'RJ-UDA',
        name: 'Udaipur',
        subDistricts: [
          { code: 'RJ-UDA-01', name: 'Girwa (Udaipur)' },
          { code: 'RJ-UDA-02', name: 'Mavli' },
          { code: 'RJ-UDA-03', name: 'Vallabhnagar' },
          { code: 'RJ-UDA-04', name: 'Salumbar' },
          { code: 'RJ-UDA-05', name: 'Kherwara' },
        ],
      },
      {
        code: 'RJ-KOT',
        name: 'Kota',
        subDistricts: [
          { code: 'RJ-KOT-01', name: 'Ladpura (Kota)' },
          { code: 'RJ-KOT-02', name: 'Digod' },
          { code: 'RJ-KOT-03', name: 'Pipalda' },
          { code: 'RJ-KOT-04', name: 'Ramganj Mandi' },
          { code: 'RJ-KOT-05', name: 'Sangod' },
        ],
      },
      {
        code: 'RJ-AJM',
        name: 'Ajmer',
        subDistricts: [
          { code: 'RJ-AJM-01', name: 'Ajmer' },
          { code: 'RJ-AJM-02', name: 'Kishangarh' },
          { code: 'RJ-AJM-03', name: 'Beawar' },
          { code: 'RJ-AJM-04', name: 'Nasirabad' },
          { code: 'RJ-AJM-05', name: 'Kekri' },
        ],
      },
      {
        code: 'RJ-NAG',
        name: 'Nagaur',
        subDistricts: [
          { code: 'RJ-NAG-01', name: 'Nagaur' },
          { code: 'RJ-NAG-02', name: 'Merta' },
          { code: 'RJ-NAG-03', name: 'Degana' },
          { code: 'RJ-NAG-04', name: 'Didwana' },
          { code: 'RJ-NAG-05', name: 'Ladnun' },
        ],
      },
    ],
  },
  {
    code: 'SK',
    name: 'Sikkim',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'SK-EAS',
        name: 'Gangtok (East Sikkim)',
        subDistricts: [
          { code: 'SK-EAS-01', name: 'Gangtok' },
          { code: 'SK-EAS-02', name: 'Pakyong' },
          { code: 'SK-EAS-03', name: 'Rongli' },
        ],
      },
      {
        code: 'SK-SOU',
        name: 'Namchi (South Sikkim)',
        subDistricts: [
          { code: 'SK-SOU-01', name: 'Namchi' },
          { code: 'SK-SOU-02', name: 'Ravangla' },
        ],
      },
    ],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    type: 'STATE',
    subDistrictLabel: 'Taluk',
    districts: [
      {
        code: 'TN-CHE',
        name: 'Chennai',
        subDistricts: [
          { code: 'TN-CHE-01', name: 'Egmore' },
          { code: 'TN-CHE-02', name: 'Mylapore' },
          { code: 'TN-CHE-03', name: 'Tondiarpet' },
          { code: 'TN-CHE-04', name: 'Velachery' },
          { code: 'TN-CHE-05', name: 'Guindy' },
        ],
      },
      {
        code: 'TN-COI',
        name: 'Coimbatore',
        subDistricts: [
          { code: 'TN-COI-01', name: 'Coimbatore South' },
          { code: 'TN-COI-02', name: 'Coimbatore North' },
          { code: 'TN-COI-03', name: 'Pollachi' },
          { code: 'TN-COI-04', name: 'Sulur' },
          { code: 'TN-COI-05', name: 'Mettupalayam' },
        ],
      },
      {
        code: 'TN-MAD',
        name: 'Madurai',
        subDistricts: [
          { code: 'TN-MAD-01', name: 'Madurai North' },
          { code: 'TN-MAD-02', name: 'Madurai South' },
          { code: 'TN-MAD-03', name: 'Melur' },
          { code: 'TN-MAD-04', name: 'Thirumangalam' },
          { code: 'TN-MAD-05', name: 'Usilampatti' },
        ],
      },
      {
        code: 'TN-SAL',
        name: 'Salem',
        subDistricts: [
          { code: 'TN-SAL-01', name: 'Salem' },
          { code: 'TN-SAL-02', name: 'Attur' },
          { code: 'TN-SAL-03', name: 'Mettur' },
          { code: 'TN-SAL-04', name: 'Omalur' },
        ],
      },
      {
        code: 'TN-TRI',
        name: 'Tiruchirappalli',
        subDistricts: [
          { code: 'TN-TRI-01', name: 'Tiruchirappalli West' },
          { code: 'TN-TRI-02', name: 'Tiruchirappalli East' },
          { code: 'TN-TRI-03', name: 'Srirangam' },
          { code: 'TN-TRI-04', name: 'Lalgudi' },
          { code: 'TN-TRI-05', name: 'Manapparai' },
        ],
      },
      {
        code: 'TN-THA',
        name: 'Thanjavur',
        subDistricts: [
          { code: 'TN-THA-01', name: 'Thanjavur' },
          { code: 'TN-THA-02', name: 'Kumbakonam' },
          { code: 'TN-THA-03', name: 'Papanasam' },
          { code: 'TN-THA-04', name: 'Pattukkottai' },
        ],
      },
    ],
  },
  {
    code: 'TG',
    name: 'Telangana',
    type: 'STATE',
    subDistrictLabel: 'Mandal',
    districts: [
      {
        code: 'TG-HYD',
        name: 'Hyderabad',
        subDistricts: [
          { code: 'TG-HYD-01', name: 'Secunderabad' },
          { code: 'TG-HYD-02', name: 'Shaikpet' },
          { code: 'TG-HYD-03', name: 'Khairatabad' },
          { code: 'TG-HYD-04', name: 'Charminar' },
          { code: 'TG-HYD-05', name: 'Amberpet' },
          { code: 'TG-HYD-06', name: 'Musheerabad' },
        ],
      },
      {
        code: 'TG-RAN',
        name: 'Rangareddy',
        subDistricts: [
          { code: 'TG-RAN-01', name: 'Rajendranagar' },
          { code: 'TG-RAN-02', name: 'Serilingampally' },
          { code: 'TG-RAN-03', name: 'Ibrahimpatnam' },
          { code: 'TG-RAN-04', name: 'Chevella' },
          { code: 'TG-RAN-05', name: 'Maheshwaram' },
        ],
      },
      {
        code: 'TG-MED',
        name: 'Medchal-Malkajgiri',
        subDistricts: [
          { code: 'TG-MED-01', name: 'Malkajgiri' },
          { code: 'TG-MED-02', name: 'Quthbullapur' },
          { code: 'TG-MED-03', name: 'Kukatpally' },
          { code: 'TG-MED-04', name: 'Medchal' },
          { code: 'TG-MED-05', name: 'Alwal' },
        ],
      },
      {
        code: 'TG-WAR',
        name: 'Warangal',
        subDistricts: [
          { code: 'TG-WAR-01', name: 'Warangal' },
          { code: 'TG-WAR-02', name: 'Narsampet' },
          { code: 'TG-WAR-03', name: 'Wardhannapet' },
        ],
      },
      {
        code: 'TG-KAR',
        name: 'Karimnagar',
        subDistricts: [
          { code: 'TG-KAR-01', name: 'Karimnagar' },
          { code: 'TG-KAR-02', name: 'Huzurabad' },
          { code: 'TG-KAR-03', name: 'Manakondur' },
          { code: 'TG-KAR-04', name: 'Choppadandi' },
        ],
      },
      {
        code: 'TG-NIZ',
        name: 'Nizamabad',
        subDistricts: [
          { code: 'TG-NIZ-01', name: 'Nizamabad North' },
          { code: 'TG-NIZ-02', name: 'Nizamabad South' },
          { code: 'TG-NIZ-03', name: 'Bodhan' },
          { code: 'TG-NIZ-04', name: 'Armoor' },
        ],
      },
    ],
  },
  {
    code: 'TR',
    name: 'Tripura',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'TR-WES',
        name: 'West Tripura (Agartala)',
        subDistricts: [
          { code: 'TR-WES-01', name: 'Agartala (Sadar)' },
          { code: 'TR-WES-02', name: 'Mohanpur' },
          { code: 'TR-WES-03', name: 'Jirania' },
        ],
      },
      {
        code: 'TR-GOM',
        name: 'Gomati (Udaipur)',
        subDistricts: [
          { code: 'TR-GOM-01', name: 'Udaipur' },
          { code: 'TR-GOM-02', name: 'Amarpur' },
          { code: 'TR-GOM-03', name: 'Karbook' },
        ],
      },
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'UP-LKO',
        name: 'Lucknow',
        subDistricts: [
          { code: 'UP-LKO-01', name: 'Lucknow Sadar' },
          { code: 'UP-LKO-02', name: 'Bakshi Ka Talab' },
          { code: 'UP-LKO-03', name: 'Mohanlalganj' },
          { code: 'UP-LKO-04', name: 'Malihabad' },
          { code: 'UP-LKO-05', name: 'Sarojini Nagar' },
        ],
      },
      {
        code: 'UP-KAN',
        name: 'Kanpur Nagar',
        subDistricts: [
          { code: 'UP-KAN-01', name: 'Kanpur Sadar' },
          { code: 'UP-KAN-02', name: 'Bilhaur' },
          { code: 'UP-KAN-03', name: 'Ghatampur' },
          { code: 'UP-KAN-04', name: 'Narwal' },
        ],
      },
      {
        code: 'UP-VAR',
        name: 'Varanasi',
        subDistricts: [
          { code: 'UP-VAR-01', name: 'Varanasi Sadar' },
          { code: 'UP-VAR-02', name: 'Pindra' },
          { code: 'UP-VAR-03', name: 'Raja Talab' },
        ],
      },
      {
        code: 'UP-PRA',
        name: 'Prayagraj (Allahabad)',
        subDistricts: [
          { code: 'UP-PRA-01', name: 'Sadar' },
          { code: 'UP-PRA-02', name: 'Phulpur' },
          { code: 'UP-PRA-03', name: 'Soraon' },
          { code: 'UP-PRA-04', name: 'Handia' },
          { code: 'UP-PRA-05', name: 'Karchhana' },
          { code: 'UP-PRA-06', name: 'Meja' },
          { code: 'UP-PRA-07', name: 'Bara' },
          { code: 'UP-PRA-08', name: 'Koraon' },
        ],
      },
      {
        code: 'UP-AGR',
        name: 'Agra',
        subDistricts: [
          { code: 'UP-AGR-01', name: 'Agra Sadar' },
          { code: 'UP-AGR-02', name: 'Etmadpur' },
          { code: 'UP-AGR-03', name: 'Fatehabad' },
          { code: 'UP-AGR-04', name: 'Kheragarh' },
          { code: 'UP-AGR-05', name: 'Bah' },
          { code: 'UP-AGR-06', name: 'Kiraoli' },
        ],
      },
      {
        code: 'UP-MEE',
        name: 'Meerut',
        subDistricts: [
          { code: 'UP-MEE-01', name: 'Meerut Sadar' },
          { code: 'UP-MEE-02', name: 'Mawana' },
          { code: 'UP-MEE-03', name: 'Sardhana' },
        ],
      },
      {
        code: 'UP-ALI',
        name: 'Aligarh',
        subDistricts: [
          { code: 'UP-ALI-01', name: 'Koil (Aligarh)' },
          { code: 'UP-ALI-02', name: 'Khair' },
          { code: 'UP-ALI-03', name: 'Atrauli' },
          { code: 'UP-ALI-04', name: 'Iglas' },
          { code: 'UP-ALI-05', name: 'Gabhana' },
        ],
      },
      {
        code: 'UP-BAR',
        name: 'Bareilly',
        subDistricts: [
          { code: 'UP-BAR-01', name: 'Bareilly Sadar' },
          { code: 'UP-BAR-02', name: 'Aonla' },
          { code: 'UP-BAR-03', name: 'Faridpur' },
          { code: 'UP-BAR-04', name: 'Baheri' },
          { code: 'UP-BAR-05', name: 'Nawabganj' },
          { code: 'UP-BAR-06', name: 'Meerganj' },
        ],
      },
      {
        code: 'UP-GOR',
        name: 'Gorakhpur',
        subDistricts: [
          { code: 'UP-GOR-01', name: 'Sadar (Gorakhpur)' },
          { code: 'UP-GOR-02', name: 'Chauri Chaura' },
          { code: 'UP-GOR-03', name: 'Sahjanwa' },
          { code: 'UP-GOR-04', name: 'Bansgaon' },
          { code: 'UP-GOR-05', name: 'Khajni' },
          { code: 'UP-GOR-06', name: 'Campierganj' },
          { code: 'UP-GOR-07', name: 'Gola' },
        ],
      },
      {
        code: 'UP-AYO',
        name: 'Ayodhya (Faizabad)',
        subDistricts: [
          { code: 'UP-AYO-01', name: 'Sadar (Ayodhya)' },
          { code: 'UP-AYO-02', name: 'Bikapur' },
          { code: 'UP-AYO-03', name: 'Rudauli' },
          { code: 'UP-AYO-04', name: 'Sohawal' },
          { code: 'UP-AYO-05', name: 'Milkipur' },
        ],
      },
      {
        code: 'UP-JHA',
        name: 'Jhansi',
        subDistricts: [
          { code: 'UP-JHA-01', name: 'Jhansi Sadar' },
          { code: 'UP-JHA-02', name: 'Mauranipur' },
          { code: 'UP-JHA-03', name: 'Garautha' },
          { code: 'UP-JHA-04', name: 'Moth' },
          { code: 'UP-JHA-05', name: 'Tahrauli' },
        ],
      },
      {
        code: 'UP-GBN',
        name: 'Gautam Buddha Nagar (Noida)',
        subDistricts: [
          { code: 'UP-GBN-01', name: 'Dadri (Noida)' },
          { code: 'UP-GBN-02', name: 'Sadar (Greater Noida)' },
          { code: 'UP-GBN-03', name: 'Jewar' },
        ],
      },
      {
        code: 'UP-GHA',
        name: 'Ghaziabad',
        subDistricts: [
          { code: 'UP-GHA-01', name: 'Ghaziabad Sadar' },
          { code: 'UP-GHA-02', name: 'Modinagar' },
          { code: 'UP-GHA-03', name: 'Loni' },
        ],
      },
      {
        code: 'UP-MAT',
        name: 'Mathura',
        subDistricts: [
          { code: 'UP-MAT-01', name: 'Mathura Sadar' },
          { code: 'UP-MAT-02', name: 'Chhata' },
          { code: 'UP-MAT-03', name: 'Mant' },
          { code: 'UP-MAT-04', name: 'Goverdhan' },
          { code: 'UP-MAT-05', name: 'Mahavan' },
        ],
      },
      {
        code: 'UP-UNN',
        name: 'Unnao',
        subDistricts: [
          { code: 'UP-UNN-01', name: 'Unnao Sadar' },
          { code: 'UP-UNN-02', name: 'Safipur' },
          { code: 'UP-UNN-03', name: 'Hasanganj' },
          { code: 'UP-UNN-04', name: 'Purwa' },
          { code: 'UP-UNN-05', name: 'Bighapur' },
          { code: 'UP-UNN-06', name: 'Bangarmau' },
        ],
      },
    ],
  },
  {
    code: 'UK',
    name: 'Uttarakhand',
    type: 'STATE',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'UK-DEH',
        name: 'Dehradun',
        subDistricts: [
          { code: 'UK-DEH-01', name: 'Dehradun Sadar' },
          { code: 'UK-DEH-02', name: 'Rishikesh' },
          { code: 'UK-DEH-03', name: 'Vikasnagar' },
          { code: 'UK-DEH-04', name: 'Chakrata' },
          { code: 'UK-DEH-05', name: 'Kalsi' },
          { code: 'UK-DEH-06', name: 'Tyuni' },
        ],
      },
      {
        code: 'UK-HAR',
        name: 'Haridwar',
        subDistricts: [
          { code: 'UK-HAR-01', name: 'Haridwar' },
          { code: 'UK-HAR-02', name: 'Roorkee' },
          { code: 'UK-HAR-03', name: 'Laksar' },
          { code: 'UK-HAR-04', name: 'Bhagwanpur' },
        ],
      },
      {
        code: 'UK-NAI',
        name: 'Nainital',
        subDistricts: [
          { code: 'UK-NAI-01', name: 'Nainital' },
          { code: 'UK-NAI-02', name: 'Haldwani' },
          { code: 'UK-NAI-03', name: 'Ramnagar' },
          { code: 'UK-NAI-04', name: 'Kaladhungi' },
          { code: 'UK-NAI-05', name: 'Dhari' },
        ],
      },
      {
        code: 'UK-ALM',
        name: 'Almora',
        subDistricts: [
          { code: 'UK-ALM-01', name: 'Almora' },
          { code: 'UK-ALM-02', name: 'Ranikhet' },
          { code: 'UK-ALM-03', name: 'Bhikiyasain' },
          { code: 'UK-ALM-04', name: 'Someshwar' },
        ],
      },
    ],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    type: 'STATE',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'WB-KOL',
        name: 'Kolkata',
        subDistricts: [
          { code: 'WB-KOL-01', name: 'Kolkata' },
        ],
      },
      {
        code: 'WB-HOW',
        name: 'Howrah',
        subDistricts: [
          { code: 'WB-HOW-01', name: 'Howrah Sadar' },
          { code: 'WB-HOW-02', name: 'Uluberia' },
          { code: 'WB-HOW-03', name: 'Bally' },
        ],
      },
      {
        code: 'WB-HOO',
        name: 'Hooghly',
        subDistricts: [
          { code: 'WB-HOO-01', name: 'Chinsurah' },
          { code: 'WB-HOO-02', name: 'Chandannagar' },
          { code: 'WB-HOO-03', name: 'Serampore' },
          { code: 'WB-HOO-04', name: 'Arambagh' },
        ],
      },
      {
        code: 'WB-NAD',
        name: 'Nadia',
        subDistricts: [
          { code: 'WB-NAD-01', name: 'Krishnanagar Sadar' },
          { code: 'WB-NAD-02', name: 'Kalyani' },
          { code: 'WB-NAD-03', name: 'Ranaghat' },
          { code: 'WB-NAD-04', name: 'Tehatta' },
        ],
      },
      {
        code: 'WB-MUR',
        name: 'Murshidabad',
        subDistricts: [
          { code: 'WB-MUR-01', name: 'Berhampore Sadar' },
          { code: 'WB-MUR-02', name: 'Lalbagh' },
          { code: 'WB-MUR-03', name: 'Jangipur' },
          { code: 'WB-MUR-04', name: 'Kandi' },
          { code: 'WB-MUR-05', name: 'Domkol' },
        ],
      },
      {
        code: 'WB-BUR',
        name: 'Purba Bardhaman',
        subDistricts: [
          { code: 'WB-BUR-01', name: 'Bardhaman Sadar North' },
          { code: 'WB-BUR-02', name: 'Bardhaman Sadar South' },
          { code: 'WB-BUR-03', name: 'Kalna' },
          { code: 'WB-BUR-04', name: 'Katwa' },
        ],
      },
      {
        code: 'WB-DAR',
        name: 'Darjeeling',
        subDistricts: [
          { code: 'WB-DAR-01', name: 'Darjeeling Sadar' },
          { code: 'WB-DAR-02', name: 'Kurseong' },
          { code: 'WB-DAR-03', name: 'Siliguri' },
          { code: 'WB-DAR-04', name: 'Mirik' },
        ],
      },
    ],
  },

  // ── 8 UNION TERRITORIES ────────────────────────────────────────────────────
  {
    code: 'AN',
    name: 'Andaman and Nicobar Islands',
    type: 'UT',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'AN-SOU',
        name: 'South Andaman (Port Blair)',
        subDistricts: [
          { code: 'AN-SOU-01', name: 'Port Blair' },
          { code: 'AN-SOU-02', name: 'Ferrargunj' },
          { code: 'AN-SOU-03', name: 'Little Andaman' },
        ],
      },
      {
        code: 'AN-NOR',
        name: 'North and Middle Andaman',
        subDistricts: [
          { code: 'AN-NOR-01', name: 'Mayabunder' },
          { code: 'AN-NOR-02', name: 'Diglipur' },
          { code: 'AN-NOR-03', name: 'Rangat' },
        ],
      },
      {
        code: 'AN-NIC',
        name: 'Nicobar',
        subDistricts: [
          { code: 'AN-NIC-01', name: 'Car Nicobar' },
          { code: 'AN-NIC-02', name: 'Nancowry' },
          { code: 'AN-NIC-03', name: 'Great Nicobar' },
        ],
      },
    ],
  },
  {
    code: 'CH',
    name: 'Chandigarh',
    type: 'UT',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'CH-CHD',
        name: 'Chandigarh',
        subDistricts: [
          { code: 'CH-CHD-01', name: 'Chandigarh' },
        ],
      },
    ],
  },
  {
    code: 'DH',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    type: 'UT',
    subDistrictLabel: 'Taluka',
    districts: [
      {
        code: 'DH-DNH',
        name: 'Dadra and Nagar Haveli',
        subDistricts: [
          { code: 'DH-DNH-01', name: 'Silvassa' },
          { code: 'DH-DNH-02', name: 'Khanvel' },
        ],
      },
      {
        code: 'DH-DAM',
        name: 'Daman',
        subDistricts: [
          { code: 'DH-DAM-01', name: 'Daman' },
        ],
      },
      {
        code: 'DH-DIU',
        name: 'Diu',
        subDistricts: [
          { code: 'DH-DIU-01', name: 'Diu' },
        ],
      },
    ],
  },
  {
    code: 'DL',
    name: 'Delhi',
    type: 'UT',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'DL-NEW',
        name: 'New Delhi',
        subDistricts: [
          { code: 'DL-NEW-01', name: 'Chanakyapuri' },
          { code: 'DL-NEW-02', name: 'Delhi Cantonment' },
          { code: 'DL-NEW-03', name: 'Vasant Vihar' },
        ],
      },
      {
        code: 'DL-SOU',
        name: 'South Delhi',
        subDistricts: [
          { code: 'DL-SOU-01', name: 'Saket' },
          { code: 'DL-SOU-02', name: 'Hauz Khas' },
          { code: 'DL-SOU-03', name: 'Mehrauli' },
        ],
      },
      {
        code: 'DL-NOR',
        name: 'North Delhi',
        subDistricts: [
          { code: 'DL-NOR-01', name: 'Model Town' },
          { code: 'DL-NOR-02', name: 'Narela' },
          { code: 'DL-NOR-03', name: 'Alipur' },
        ],
      },
      {
        code: 'DL-EAS',
        name: 'East Delhi',
        subDistricts: [
          { code: 'DL-EAS-01', name: 'Preet Vihar' },
          { code: 'DL-EAS-02', name: 'Mayur Vihar' },
          { code: 'DL-EAS-03', name: 'Gandhi Nagar' },
        ],
      },
      {
        code: 'DL-WES',
        name: 'West Delhi',
        subDistricts: [
          { code: 'DL-WES-01', name: 'Patel Nagar' },
          { code: 'DL-WES-02', name: 'Punjabi Bagh' },
          { code: 'DL-WES-03', name: 'Rajouri Garden' },
        ],
      },
    ],
  },
  {
    code: 'JK',
    name: 'Jammu and Kashmir',
    type: 'UT',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'JK-SRI',
        name: 'Srinagar',
        subDistricts: [
          { code: 'JK-SRI-01', name: 'Srinagar Central' },
          { code: 'JK-SRI-02', name: 'Eidgah' },
          { code: 'JK-SRI-03', name: 'Pantha Chowk' },
          { code: 'JK-SRI-04', name: 'Shalteng' },
        ],
      },
      {
        code: 'JK-JAM',
        name: 'Jammu',
        subDistricts: [
          { code: 'JK-JAM-01', name: 'Jammu' },
          { code: 'JK-JAM-02', name: 'Jammu South' },
          { code: 'JK-JAM-03', name: 'Akhnoor' },
          { code: 'JK-JAM-04', name: 'RS Pura' },
          { code: 'JK-JAM-05', name: 'Bishnah' },
        ],
      },
      {
        code: 'JK-ANA',
        name: 'Anantnag',
        subDistricts: [
          { code: 'JK-ANA-01', name: 'Anantnag' },
          { code: 'JK-ANA-02', name: 'Bijbehara' },
          { code: 'JK-ANA-03', name: 'Dooru' },
          { code: 'JK-ANA-04', name: 'Pahalgam' },
        ],
      },
      {
        code: 'JK-BAR',
        name: 'Baramulla',
        subDistricts: [
          { code: 'JK-BAR-01', name: 'Baramulla' },
          { code: 'JK-BAR-02', name: 'Sopore' },
          { code: 'JK-BAR-03', name: 'Pattan' },
          { code: 'JK-BAR-04', name: 'Uri' },
        ],
      },
    ],
  },
  {
    code: 'LA',
    name: 'Ladakh',
    type: 'UT',
    subDistrictLabel: 'Tehsil',
    districts: [
      {
        code: 'LA-LEH',
        name: 'Leh',
        subDistricts: [
          { code: 'LA-LEH-01', name: 'Leh' },
          { code: 'LA-LEH-02', name: 'Nubra (Diskit)' },
          { code: 'LA-LEH-03', name: 'Khaltsi' },
          { code: 'LA-LEH-04', name: 'Nyoma' },
          { code: 'LA-LEH-05', name: 'Durbuk' },
        ],
      },
      {
        code: 'LA-KAR',
        name: 'Kargil',
        subDistricts: [
          { code: 'LA-KAR-01', name: 'Kargil' },
          { code: 'LA-KAR-02', name: 'Zanskar (Padum)' },
          { code: 'LA-KAR-03', name: 'Sankoo' },
          { code: 'LA-KAR-04', name: 'Drass' },
          { code: 'LA-KAR-05', name: 'Shakar Chiktan' },
        ],
      },
    ],
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    type: 'UT',
    subDistrictLabel: 'Sub-District',
    districts: [
      {
        code: 'LD-LAK',
        name: 'Lakshadweep',
        subDistricts: [
          { code: 'LD-LAK-01', name: 'Kavaratti' },
          { code: 'LD-LAK-02', name: 'Agatti' },
          { code: 'LD-LAK-03', name: 'Amini' },
          { code: 'LD-LAK-04', name: 'Andrott' },
          { code: 'LD-LAK-05', name: 'Minicoy' },
        ],
      },
    ],
  },
  {
    code: 'PY',
    name: 'Puducherry',
    type: 'UT',
    subDistrictLabel: 'Taluk',
    districts: [
      {
        code: 'PY-PUD',
        name: 'Puducherry',
        subDistricts: [
          { code: 'PY-PUD-01', name: 'Puducherry' },
          { code: 'PY-PUD-02', name: 'Oulgaret' },
          { code: 'PY-PUD-03', name: 'Villianur' },
          { code: 'PY-PUD-04', name: 'Bahour' },
        ],
      },
      {
        code: 'PY-KAR',
        name: 'Karaikal',
        subDistricts: [
          { code: 'PY-KAR-01', name: 'Karaikal' },
          { code: 'PY-KAR-02', name: 'Thirunallar' },
        ],
      },
      {
        code: 'PY-MAH',
        name: 'Mahe',
        subDistricts: [
          { code: 'PY-MAH-01', name: 'Mahe' },
        ],
      },
      {
        code: 'PY-YAN',
        name: 'Yanam',
        subDistricts: [
          { code: 'PY-YAN-01', name: 'Yanam' },
        ],
      },
    ],
  },
];
