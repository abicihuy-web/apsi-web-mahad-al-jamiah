'use client'
import { AppProvider, useApp } from './store'
import { Logo, ToastProvider } from './ui'
import { ConfirmationScreen, HomeScreen, QuotaScreen, RegisterScreen, StatusScreen } from './public'
import {
  DashboardScreen,
  DetailScreen,
  ManualScreen,
  MuiScreen,
  RegistrantsScreen,
  SettingsScreen,
  WavesScreen,
  AccountsScreen,
} from './admin'
import { ImportScreen } from './importer'
import { LoginScreen } from './auth'
import { RegisterLamaScreen } from './lama'
import { ActivitiesScreen, CheckinScreen, RekapScreen, StaffDashboard, VersiScreen } from './staff'
import { HafalanDetailScreen, HafalanScreen } from './hafalan'
import {
  ExJadwalScreen,
  ExNilaiScreen,
  ExRiwayatScreen,
  ExamResultsScreen,
  ExamsScreen,
  SyahadahScreen,
} from './exam'
import { RecapScreen, TrackRecordScreen } from './report'
import {
  MhsHafalan,
  MhsHafalanDetail,
  MhsHasil,
  MhsHome,
  MhsJadwal,
  MhsNilai,
  MhsProfil,
  MhsRiwayat,
  MhsSyahadah,
  MhsTrack,
  MhsUjian,
} from './mhs'

export function Router() {
  const { route, role, loading } = useApp()
  if (loading)
    return (
      <div className="app-loading" role="status" aria-live="polite">
        <div className="app-loading-card">
          <Logo />
          <p>Memuat data dari server…</p>
        </div>
      </div>
    )
  switch (route.name) {
    case 'register':
      return <RegisterScreen />
    case 'registerLama':
      return <RegisterLamaScreen />
    case 'confirmation':
      return <ConfirmationScreen />
    case 'status':
      return <StatusScreen />
    case 'quota':
      return <QuotaScreen />
    case 'login':
      return <LoginScreen />
    case 'dashboard':
      return role === 'musyrifah' ? (
        <StaffDashboard />
      ) : role === 'penguji' ? (
        <ExJadwalScreen />
      ) : role === 'mahasantri' ? (
        <MhsHome />
      ) : (
        <DashboardScreen />
      )
    case 'registrants':
      return <RegistrantsScreen mode="all" />
    case 'payments':
      return <RegistrantsScreen mode="payments" />
    case 'manual':
      return <ManualScreen />
    case 'import':
      return <ImportScreen />
    case 'waves':
      return <WavesScreen />
    case 'mui':
      return <MuiScreen />
    case 'detail':
      return <DetailScreen />
    case 'settings':
      return <SettingsScreen />
    case 'accounts':
      return <AccountsScreen />
    case 'checkin':
      return <CheckinScreen />
    case 'activities':
      return <ActivitiesScreen />
    case 'rekap':
      return <RekapScreen />
    case 'recap':
      return <RecapScreen />
    case 'trackRecord':
      return <TrackRecordScreen />
    case 'versi':
      return <VersiScreen />
    case 'hafalan':
      return <HafalanScreen />
    case 'hafalanDetail':
      return <HafalanDetailScreen />
    case 'exams':
      return <ExamsScreen />
    case 'examResults':
      return <ExamResultsScreen />
    case 'syahadah':
      return <SyahadahScreen />
    case 'exJadwal':
      return <ExJadwalScreen />
    case 'exNilai':
      return <ExNilaiScreen />
    case 'exRiwayat':
      return <ExRiwayatScreen />
    case 'mhsHafalan':
      return <MhsHafalan />
    case 'mhsHafalanDetail':
      return <MhsHafalanDetail />
    case 'mhsUjian':
      return <MhsUjian />
    case 'mhsRiwayat':
      return <MhsRiwayat />
    case 'mhsHasil':
      return <MhsHasil />
    case 'mhsNilai':
      return <MhsNilai />
    case 'mhsTrack':
      return <MhsTrack />
    case 'mhsProfil':
      return <MhsProfil />
    case 'mhsJadwal':
      return <MhsJadwal />
    case 'mhsSyahadah':
      return <MhsSyahadah />
    default:
      return <HomeScreen />
  }
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <Router />
      </AppProvider>
    </ToastProvider>
  )
}
