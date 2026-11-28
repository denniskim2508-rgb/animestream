import { Routes, Route } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Home from './pages/Home'
import Browse from './pages/Browse'
import GenresIndex from './pages/GenresIndex'
import GenrePage from './pages/GenrePage'
import AnimeDetail from './pages/AnimeDetail'
import VideoPlayer from './pages/VideoPlayer'
import SearchPage from './pages/Search'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import Profile from './pages/Profile'
import About from './pages/About'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import TermsOfService from './pages/TermsOfService'
import PrivacyPolicy from './pages/PrivacyPolicy'
import DMCA from './pages/DMCA'
import HelpCenter from './pages/HelpCenter'
import MangaHome from './pages/MangaHome'
import MangaDetail from './pages/MangaDetail'
import MangaReader from './pages/MangaReader'
import MangaSearch from './pages/MangaSearch'
import AdminProviders from './pages/AdminProviders'
import { SkeletonPage } from './components/ui/Skeleton'
import { useAuth } from './context/AuthContext'

function PageLoader() {
  return <SkeletonPage />
}

function Layout({ children }) {
  return (
    <>
      <Navbar />
      <main>{children}</main>
      <Footer />
    </>
  )
}

export default function App() {
  // Only held back while the saved session is being restored, instead of a
  // fixed delay that made every cold load wait on nothing.
  const { loading } = useAuth()

  if (loading) return <PageLoader />

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Layout>
            <Home />
          </Layout>
        }
      />
      <Route
        path="/home"
        element={
          <Layout>
            <Home />
          </Layout>
        }
      />
      <Route
        path="/browse"
        element={
          <Layout>
            <Browse />
          </Layout>
        }
      />
      <Route
        path="/genres"
        element={
          <Layout>
            <GenresIndex />
          </Layout>
        }
      />
      <Route
        path="/genres/:genreId"
        element={
          <Layout>
            <GenrePage />
          </Layout>
        }
      />
      <Route
        path="/anime/:id"
        element={
          <Layout>
            <AnimeDetail />
          </Layout>
        }
      />
      <Route path="/watch/:animeId/:episode" element={<VideoPlayer />} />
      <Route
        path="/search"
        element={
          <Layout>
            <SearchPage />
          </Layout>
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route
        path="/profile"
        element={
          <Layout>
            <Profile />
          </Layout>
        }
      />
      <Route
        path="/about"
        element={
          <Layout>
            <About />
          </Layout>
        }
      />
      <Route
        path="/notifications"
        element={
          <Layout>
            <Notifications />
          </Layout>
        }
      />
      <Route
        path="/settings"
        element={
          <Layout>
            <Settings />
          </Layout>
        }
      />
      <Route
        path="/terms"
        element={
          <Layout>
            <TermsOfService />
          </Layout>
        }
      />
      <Route
        path="/privacy"
        element={
          <Layout>
            <PrivacyPolicy />
          </Layout>
        }
      />
      <Route
        path="/dmca"
        element={
          <Layout>
            <DMCA />
          </Layout>
        }
      />
      <Route
        path="/help"
        element={
          <Layout>
            <HelpCenter />
          </Layout>
        }
      />
      <Route
        path="/manga"
        element={
          <Layout>
            <MangaHome />
          </Layout>
        }
      />
      <Route
        path="/manga/search"
        element={
          <Layout>
            <MangaSearch />
          </Layout>
        }
      />
      <Route
        path="/manga/:id"
        element={
          <Layout>
            <MangaDetail />
          </Layout>
        }
      />
      <Route path="/manga/:id/read/:chapterId" element={<MangaReader />} />
      <Route
        path="/admin/providers"
        element={
          <Layout>
            <AdminProviders />
          </Layout>
        }
      />
    </Routes>
  )
}
