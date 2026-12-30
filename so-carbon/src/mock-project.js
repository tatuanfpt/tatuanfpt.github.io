import { Project } from './project.js';

/** Invented lots, people, measurements and amounts. */
export const mockProject = () =>
  new Project({
    year: 2026,
    previousYear: 2021,
    lots: [
      { id: 'lo-1', name: 'Lô Khe Sương', areaCentiHa: 4250 },
      { id: 'lo-2', name: 'Lô Dốc Mây', areaCentiHa: 6320 },
      { id: 'lo-3', name: 'Lô Suối Cạn', areaCentiHa: 2875 },
      { id: 'lo-4', name: 'Lô Đồi Lim', areaCentiHa: 5100 },
      { id: 'lo-5', name: 'Lô Bãi Đá', areaCentiHa: 3540 },
      { id: 'lo-6', name: 'Lô Đỉnh Gió', areaCentiHa: 1980 },
    ],
    plots: [
      plot('lo-1', 1, 2026, 312_400, 'Đội A', '2026-03-12T09:10'),
      plot('lo-1', 2, 2026, 298_700, 'Đội A', '2026-03-12T14:25'),
      plot('lo-1', 3, 2026, 325_100, 'Đội A', '2026-03-13T08:40'),
      plot('lo-1', 1, 2021, 268_000, 'Đội B', '2021-04-06T09:00'),
      plot('lo-1', 2, 2021, 259_300, 'Đội B', '2021-04-06T13:30'),
      plot('lo-1', 3, 2021, 274_600, 'Đội B', '2021-04-07T08:15'),
      plot('lo-2', 1, 2026, 241_800, 'Đội A', '2026-03-20T08:50'),
      plot('lo-2', 2, 2026, 255_000, 'Đội A', '2026-03-20T13:05'),
      // Far from its neighbours, for trying out exclusion.
      plot('lo-2', 3, 2026, 412_600, 'Đội C', '2026-03-21T10:20'),
      plot('lo-2', 1, 2021, 205_200, 'Đội B', '2021-04-12T09:45'),
      plot('lo-2', 2, 2021, 214_900, 'Đội B', '2021-04-12T14:00'),
      plot('lo-3', 1, 2026, 187_500, 'Đội C', '2026-04-02T09:30', { photo: false }),
      plot('lo-3', 2, 2026, 176_900, 'Đội C', '2026-04-02T15:10'),
      plot('lo-3', 1, 2021, 158_100, 'Đội B', '2021-04-20T09:20'),
      plot('lo-3', 2, 2021, 150_700, 'Đội B', '2021-04-20T14:40'),
      plot('lo-4', 1, 2026, 356_200, 'Đội A', '2026-04-11T08:35'),
      plot('lo-4', 2, 2026, 341_900, null, null, { position: false }),
      plot('lo-4', 3, 2026, 349_000, 'Đội A', '2026-04-11T15:55'),
      plot('lo-5', 1, 2021, 221_000, 'Đội B', '2021-05-04T10:00'),
      plot('lo-5', 2, 2021, 230_400, 'Đội B', '2021-05-04T14:20'),
      plot('lo-6', 1, 2026, 402_300, 'Đội C', '2026-04-25T09:05'),
      plot('lo-6', 2, 2026, 388_800, 'Đội C', '2026-04-25T13:45'),
      plot('lo-6', 1, 2021, 371_500, 'Đội B', '2021-05-11T09:30'),
      plot('lo-6', 2, 2021, 360_200, 'Đội B', '2021-05-11T14:10'),
    ],
    expenses: [
      cost(1, 'Tuần tra bảo vệ rừng', '2022-09-05', 84_600_000, 'lo-2'),
      cost(2, 'Tuần tra bảo vệ rừng', '2023-09-08', 72_000_000, 'lo-5'),
      cost(3, 'Ảnh viễn thám', '2025-11-10', 145_000_000, null),
      cost(4, 'Tập huấn đội đo', '2026-02-18', 23_900_000, 'lo-1'),
      cost(5, 'Đo ô mẫu', '2026-03-13', 96_500_000, 'lo-1'),
      cost(6, 'Đo ô mẫu', '2026-03-21', 118_000_000, 'lo-2'),
      cost(7, 'Đo ô mẫu', '2026-04-02', 64_200_000, 'lo-3'),
      cost(8, 'Đo ô mẫu', '2026-04-11', 102_750_000, 'lo-4'),
      cost(9, 'Đo ô mẫu', '2026-04-25', 58_300_000, 'lo-6'),
      cost(10, 'Viết văn kiện dự án', '2026-06-03', 210_000_000, null),
    ],
  });

function plot(lotId, number, year, kgPerHa, measuredBy, measuredAt, { photo = true, position = true } = {}) {
  return {
    id: `${lotId}-${year}-${number}`,
    lotId,
    number,
    year,
    // CO2e per hectare. An input from the project's own method.
    kgPerHa,
    measuredBy,
    measuredAt,
    // Meters on an invented local grid, so mock plots point nowhere real.
    position: position
      ? { east: 1200 + (kgPerHa % 700), north: 3400 + (kgPerHa % 900), errorCm: 180 + number * 45 }
      : null,
    hasPhoto: photo,
    excluded: null,
  };
}

const cost = (n, name, date, dong, lotId) => ({
  id: `chi-${n}`,
  name,
  date,
  // One share, or two after a split. The first keeps the original lot; null is shared by the project.
  shares: [{ lotId, dong }],
});
