import {
  SECTORS,
  MAX_PASSENGERS,
  findNearestSector,
} from '../src/constants/sectors';

describe('sectors constants', () => {
  describe('SECTORS', () => {
    it('should have 5 defined sectors', () => {
      expect(SECTORS).toHaveLength(5);
    });

    it('should have unique sector IDs', () => {
      const ids = SECTORS.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('should have valid coordinate centers for all sectors', () => {
      for (const sector of SECTORS) {
        expect(sector.center.lat).toBeDefined();
        expect(sector.center.lng).toBeDefined();
        expect(typeof sector.center.lat).toBe('number');
        expect(typeof sector.center.lng).toBe('number');
      }
    });

    it('should contain the expected sector IDs', () => {
      const ids = SECTORS.map((s) => s.id).sort();
      expect(ids).toEqual(['la_boca', 'la_loma', 'las_gilces', 'los_arenales', 'malecon']);
    });

    it('each sector should have a name and markerColor', () => {
      for (const sector of SECTORS) {
        expect(sector.name.length).toBeGreaterThan(0);
        expect(sector.markerColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    });
  });

  it('allows up to the technical passenger limit', () => {
    expect(MAX_PASSENGERS).toBe(20);
  });

  describe('findNearestSector', () => {
    it.each([
      ['la_boca', -0.80147852, -80.52098189],
      ['las_gilces', -0.82141437, -80.52405601],
      ['los_arenales', -0.8567572, -80.53186699],
      ['malecon', -0.8699838, -80.53995042],
      ['la_loma', -0.88463806, -80.54802452],
    ])('should return %s for its own pin', (id, lat, lng) => {
      expect(findNearestSector(lat, lng).id).toBe(id);
    });

    it('should pick the closest sector for a point between two sectors', () => {
      // Un punto en el centro de Crucita (-0.863, -80.537) queda entre Los Arenales y el Malecon.
      const result = findNearestSector(-0.86297781, -80.53690632);
      expect(['los_arenales', 'malecon']).toContain(result.id);
    });

    it('should return the closest sector even for distant coordinates', () => {
      // Lejos al norte: el sector mas norte es La Boca
      expect(findNearestSector(-0.7, -80.52).id).toBe('la_boca');
    });

    it('should always return a valid Sector object', () => {
      const result = findNearestSector(0, 0);
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('center');
      expect(result).toHaveProperty('markerColor');
    });
  });
});
