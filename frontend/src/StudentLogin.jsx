
import { useState } from "react";
import "./StudentLogin.css";

function StudentLogin({ onClose, onLogin }) {
  const [showPassword, setShowPassword] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [otpMode, setOtpMode] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [studentId, setStudentId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("CSE");

  const [otp, setOtp] = useState("");
  const [challengeToken, setChallengeToken] = useState("");

  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [loading, setLoading] = useState(false);

  const showMessage = (text, type) => {
    setMessage(text);
    setMessageType(type);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("http://localhost:5000/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          identifier,
          password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        showMessage(data.message || "Login failed.", "error");
        return;
      }

      if (!data.requiresOtp || !data.challengeToken) {
        showMessage(
          "OTP verification could not be started. Please try again.",
          "error"
        );
        return;
      }

      setChallengeToken(data.challengeToken);
      setOtp("");
      setOtpMode(true);
      showMessage(
        data.message || "A verification code has been sent to your email.",
        "success"
      );
    } catch (error) {
      showMessage("Cannot connect to server. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();

    if (otp.length !== 6) {
      showMessage("Please enter the 6-digit OTP.", "error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        "http://localhost:5000/api/verify-login-otp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            challengeToken,
            otp
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        showMessage(data.message || "Invalid OTP. Please try again.", "error");
        return;
      }

      if (!data.token || !data.user) {
        showMessage("Login verification failed. Please try again.", "error");
        return;
      }

      const storage = rememberMe ? localStorage : sessionStorage;

      const otherStorage = rememberMe ? sessionStorage : localStorage;
      otherStorage.removeItem("token");
      otherStorage.removeItem("user");

      storage.setItem("token", data.token);
      storage.setItem("user", JSON.stringify(data.user));

      setChallengeToken("");
      setOtp("");
      showMessage("Login successful!", "success");

      if (onLogin) {
        onLogin(data.user);
      }

      setTimeout(() => {
        if (onClose) {
          onClose();
        }
      }, 800);
    } catch (error) {
      showMessage("Cannot connect to server. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!challengeToken) {
      showMessage("Please login again to request a new OTP.", "error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        "http://localhost:5000/api/resend-login-otp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            challengeToken
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        showMessage(data.message || "Could not resend OTP.", "error");
        return;
      }

      setOtp("");
      showMessage(data.message || "A new OTP has been sent to your email.", "success");
    } catch (error) {
      showMessage("Cannot connect to server. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("http://localhost:5000/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          student_id: studentId,
          name,
          email,
          password,
          department
        })
      });

      const data = await response.json();

      if (!response.ok) {
        showMessage(data.message || "Registration failed.", "error");
        return;
      }

      setIdentifier(studentId);
      setPassword("");
      setStudentId("");
      setName("");
      setEmail("");
      setDepartment("CSE");
      setIsRegister(false);

      showMessage("Account created successfully! Please login.", "success");
    } catch (error) {
      showMessage("Cannot connect to server. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setOtpMode(false);
    setOtp("");
    setChallengeToken("");
    setMessage("");
    setMessageType("");
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <button
          className="login-close"
          type="button"
          onClick={onClose}
        >
          ×
        </button>

        <div className="login-logo">
          <span>NoteNest</span>
        </div>

        <div className="login-heading">
          <h2>
            {otpMode
              ? "Email Verification"
              : isRegister
              ? "Create Account"
              : "Student Login"}
          </h2>

          <p>
            {otpMode
              ? "Enter the 6-digit verification code sent to your registered email."
              : isRegister
              ? "Create your student account to get started."
              : "Welcome back! Please login to your account."}
          </p>
        </div>

        {message && (
          <div className={`login-message ${messageType}`}>
            {message}
          </div>
        )}

        {otpMode ? (
          <form onSubmit={handleVerifyOtp}>
            <div className="login-input-group">
              <label>Verification Code</label>

              <input
                type="text"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                maxLength="6"
                autoComplete="one-time-code"
                required
              />
            </div>

            <button
              type="submit"
              className="login-submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

            <p className="login-register">
              Didn't receive the code?{" "}
              <a
                href="#resend"
                onClick={(e) => {
                  e.preventDefault();
                  if (!loading) handleResendOtp();
                }}
              >
                Resend OTP
              </a>
            </p>

            <p className="login-register">
              <a
                href="#back"
                onClick={(e) => {
                  e.preventDefault();
                  handleBackToLogin();
                }}
              >
                Back to Login
              </a>
            </p>
          </form>
        ) : isRegister ? (
          <form onSubmit={handleRegister}>
            <div className="login-input-group">
              <label>Student ID</label>
              <input
                type="text"
                placeholder="Enter your student ID"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                required
              />
            </div>

            <div className="login-input-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="login-input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="login-input-group">
              <label>Department</label>
              <input
                type="text"
                placeholder="Enter your department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
              />
            </div>

            <div className="login-input-group">
              <label>Password</label>

              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength="6"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? "Creating Account..." : "Create Account"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin}>
            <div className="login-input-group">
              <label>Student ID or Email</label>
              <input
                type="text"
                placeholder="Enter your student ID or email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div className="login-input-group">
              <label>Password</label>

              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="login-options">
              <label className="remember-option">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Remember me
              </label>

              <a
                href="#forgot"
                onClick={(e) => {
                  e.preventDefault();
                  showMessage(
                    "Password reset is not available yet.",
                    "error"
                  );
                }}
              >
                Forgot Password?
              </a>
            </div>

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? "Sending OTP..." : "Login"}
            </button>
          </form>
        )}

        {!otpMode && (
          <>
            <div className="login-divider">
              <span>OR</span>
            </div>

            <p className="login-register">
              {isRegister
                ? "Already have an account? "
                : "Don't have an account? "}

              <a
                href="#register"
                onClick={(e) => {
                  e.preventDefault();
                  setIsRegister(!isRegister);
                  setMessage("");
                  setPassword("");
                  setShowPassword(false);
                }}
              >
                {isRegister ? "Login" : "Create Account"}
              </a>
            </p>
          </>
        )}

        <p className="login-footer">
          © 2026 NoteNest. All rights reserved.
        </p>
      </div>
    </div>
  );
}

export default StudentLogin;
