import { MAHARASHTRA_36_DISTRICTS } from './maharashtraDistrictsMaster';

export const OFFICIAL_36_MAHARASHTRA_DISTRICTS = MAHARASHTRA_36_DISTRICTS.map((d) => ({
  ...d,
  districtId: d.district_id,
  districtName: d.district_name,
}));

export { MAHARASHTRA_36_DISTRICTS };
