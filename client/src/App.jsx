import AuthPage from "./pages/AuthPage";
import { Route, Routes } from "react-router-dom";
import StudentDashboard from "./pages/StudentDashboard";
import ExamPage from "./pages/ExamPage";
import ResultPage from "./pages/ResultPage";
import ProtectedRoute from "./components/ProtectedRoute";
import TeacherDashboard from "./pages/TeacherDashboard";
import CreateExam from "./pages/createExam";
import AddQuestions from "./pages/addQuestions";
import TeacherLayout from "./components/TeacherLayout";
import StudentLayout from "./components/StudentLayout";
import TeacherResults from "./pages/TeacherResults";
import StudentAttempts from "./pages/StudentAttempts";
import EditExam from "./pages/EditExam";
import ArchivedExams from "./pages/ArchivedExams";

const App = () => {
  return (
    <Routes>
      <Route path="/" element={<AuthPage key="login" />} />
      <Route path="/register" element={<AuthPage key="register" register />} />
      <Route
        path="/exam/:examId"
        element={
          <ProtectedRoute roles={["student"]}>
            <ExamPage />
          </ProtectedRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute roles={["student"]}>
            <StudentLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<StudentDashboard />} />
        <Route path="/result/:attemptId" element={<ResultPage />} />
        <Route path="/attempts" element={<StudentAttempts />} />
      </Route>

      <Route
        element={
          <ProtectedRoute roles={["teacher", "org_admin"]}>
            <TeacherLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/teacher" element={<TeacherDashboard />} />
        <Route path="/teacher/archived" element={<ArchivedExams />} />
        <Route path="/exams" element={<CreateExam />} />
        <Route path="/teacher/exams/:examId/edit" element={<EditExam />} />
        <Route path="/add-questions" element={<AddQuestions />} />
        <Route path="/teacher-results/:examId" element={<TeacherResults />} />
      </Route>
    </Routes>
  );
};

export default App;
