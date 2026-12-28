import { Routes, Route } from "react-router";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "./test-utils";
import WelcomePage from "../app/pages/WelcomePage";
import PatientLogin from "../app/pages/auth/PatientLogin";
import DoctorLogin from "../app/pages/auth/DoctorLogin";
import DoctorSignup from "../app/pages/auth/DoctorSignup";
import DualLogin from "../app/pages/auth/DualLogin";
import { GlassmorphicLoginCard } from "../app/components/GlassmorphicLoginCard";

vi.mock("../app/components/DnaCanvas3D", () => ({
  DnaCanvas3D: ({paused}: {paused: boolean}) => <div data-testid="dna-canvas" data-paused={paused} />,
}));

describe("Auth & Landing Page Components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  describe("WelcomePage Component", () => {
    it("presents the interactive model, platform tour and both portals", () => {
      renderWithProviders(<WelcomePage />);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/your health,.*decoded/i);
      expect(screen.getByTestId("dna-canvas")).toHaveAttribute("data-paused", "false");
      fireEvent.click(screen.getByRole("button", {name: "Pause animation"}));
      expect(screen.getByTestId("dna-canvas")).toHaveAttribute("data-paused", "true");
      fireEvent.click(screen.getByRole("button", {name: "Play animation"}));
      expect(screen.getByTestId("dna-canvas")).toHaveAttribute("data-paused", "false");

      const results = screen.getByRole("button", {name: /explore your results/i});
      fireEvent.click(results);
      expect(results).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("button", {name: /add your lab report/i})).toHaveAttribute("aria-expanded", "false");
      expect(screen.getByRole("link", {name: "Patient portal"})).toHaveAttribute("href", "/login/patient");
      expect(screen.getByRole("link", {name: "Doctor portal"})).toHaveAttribute("href", "/login/doctor");
      expect(screen.getByRole("link", {name: "Sign in"})).toHaveAttribute("href", "/login");
    });

    it("starts paused with reduced motion and opens only the selected login screen", () => {
      vi.mocked(window.matchMedia).mockImplementation(query => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
      renderWithProviders(
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/login/doctor" element={<DoctorLogin />} />
        </Routes>
      );

      expect(screen.getByTestId("dna-canvas")).toHaveAttribute("data-paused", "true");
      expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("link", {name: "Doctor portal"}));
      expect(screen.getByLabelText("Email address")).toHaveAttribute("placeholder", "dr.smith@zebrasynapse.io");
      expect(screen.queryByRole("link", {name: "Patient portal"})).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("link", {name: "Back home"}));
      expect(screen.getByRole("link", {name: "Patient portal"})).toBeInTheDocument();
    });

    it("opens and dismisses section navigation on small screens", () => {
      renderWithProviders(<WelcomePage />);
      fireEvent.click(screen.getByRole("button", {name: "Open menu"}));
      expect(screen.getByRole("button", {name: "Close menu"})).toHaveAttribute("aria-expanded", "true");
      fireEvent.keyDown(window, {key: "Escape"});
      expect(screen.getByRole("button", {name: "Open menu"})).toHaveAttribute("aria-expanded", "false");
    });

    it("opens registration at the top of the form from the portal section", () => {
      renderWithProviders(
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/signup/doctor" element={<DoctorSignup />} />
        </Routes>
      );
      vi.mocked(window.scrollTo).mockClear();
      fireEvent.click(screen.getByRole("link", {name: "Create a doctor account"}));
      expect(screen.getByRole("heading", {name: "Create your account"})).toBeInTheDocument();
      expect(screen.getByLabelText(/license number/i)).toBeInTheDocument();
      expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
    });
  });

  describe("GlassmorphicLoginCard Component", () => {
    it("renders email and password inputs with role switching tabs", () => {
      renderWithProviders(<GlassmorphicLoginCard initialTab="patient" />);

      expect(screen.getByPlaceholderText(/patient@zebrasynapse\.io/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText("••••••••••••")).toBeInTheDocument();

      const doctorBtn = screen.getByRole("button", { name: /doctor/i });
      fireEvent.click(doctorBtn);

      expect(screen.getByPlaceholderText(/dr\.smith@zebrasynapse\.io/i)).toBeInTheDocument();
    });

    it("toggles password visibility when toggle button is clicked", () => {
      renderWithProviders(<GlassmorphicLoginCard initialTab="patient" />);

      const pwdInput = screen.getByPlaceholderText("••••••••••••");
      expect(pwdInput).toHaveAttribute("type", "password");

      // Find the toggle button adjacent to password input
      const toggleBtn = pwdInput.parentElement?.querySelector("button");
      expect(toggleBtn).toBeInTheDocument();
      if (toggleBtn) {
        fireEvent.click(toggleBtn);
        expect(pwdInput).toHaveAttribute("type", "text");
      }
    });
  });

  describe("Dedicated Auth Pages", () => {
    it("renders PatientLogin page with login form", () => {
      renderWithProviders(<PatientLogin />);
      expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Patient" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup/patient");
    });

    it("renders DoctorLogin page with login form", () => {
      renderWithProviders(<DoctorLogin />);
      expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Doctor" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup/doctor");
    });

    it("renders DualLogin portal selector with Patient and Clinician options", () => {
      renderWithProviders(<DualLogin />);
      expect(screen.getByText(/Sign in to your workspace/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^patient$/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^clinician$/i })).toBeInTheDocument();
    });
  });
});
