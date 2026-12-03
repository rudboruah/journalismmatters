import { MotionConfig } from 'framer-motion'
import { Navigate, Route, Routes } from 'react-router-dom'
import SiteLayout from '@/components/site/SiteLayout'
import DeskLayout from '@/components/desk/DeskLayout'
import RequirePage from '@/components/desk/RequirePage'
import DeskAdmin from '@/pages/desk/DeskAdmin'
import DeskLogin from '@/pages/desk/DeskLogin'
import DeskOverview from '@/pages/desk/DeskOverview'
import DeskStories from '@/pages/desk/DeskStories'
import DeskSubmissionDetail from '@/pages/desk/DeskSubmissionDetail'
import DeskSubmissions from '@/pages/desk/DeskSubmissions'
import HomePage from '@/pages/site/HomePage'
import ImpactStoriesPage from '@/pages/site/ImpactStoriesPage'
import ManifestoPage from '@/pages/site/ManifestoPage'
import MapPage from '@/pages/site/MapPage'
import ResearchDataPage from '@/pages/site/ResearchDataPage'
import StoryPage from '@/pages/site/StoryPage'
import SubmitPage from '@/pages/site/SubmitPage'
import VideoPage from '@/pages/site/VideoPage'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        {/* Public site */}
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/stories" element={<ImpactStoriesPage />} />
          <Route path="/stories/:slug" element={<StoryPage />} />
          <Route path="/manifesto" element={<ManifestoPage />} />
          <Route path="/why-it-matters" element={<Navigate to="/manifesto#why-it-matters" replace />} />
          <Route path="/sustaining" element={<Navigate to="/manifesto#sustaining" replace />} />
          <Route path="/about" element={<Navigate to="/manifesto#about" replace />} />
          <Route path="/research" element={<ResearchDataPage />} />
          <Route path="/video" element={<VideoPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/submit" element={<SubmitPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>

        {/* Editorial desk */}
        <Route path="/desk/login" element={<DeskLogin />} />
        <Route path="/desk" element={<DeskLayout />}>
          <Route
            index
            element={
              <RequirePage page="overview">
                <DeskOverview />
              </RequirePage>
            }
          />
          <Route
            path="submissions"
            element={
              <RequirePage page="submissions">
                <DeskSubmissions />
              </RequirePage>
            }
          />
          <Route
            path="submissions/:id"
            element={
              <RequirePage page="submissions">
                <DeskSubmissionDetail />
              </RequirePage>
            }
          />
          <Route
            path="stories"
            element={
              <RequirePage page="stories">
                <DeskStories />
              </RequirePage>
            }
          />
          <Route
            path="admin"
            element={
              <RequirePage page="admin">
                <DeskAdmin />
              </RequirePage>
            }
          />
          <Route path="*" element={<Navigate to="/desk" replace />} />
        </Route>
      </Routes>
    </MotionConfig>
  )
}
