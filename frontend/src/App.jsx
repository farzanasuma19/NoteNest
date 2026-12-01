
import { useState, useEffect } from "react";
import "./App.css";
import StudentLogin from "./StudentLogin";

const resources = [
  {
    id: 1,
    title: "Digital Logic Design Notes",
    courseCode: "CSE 211",
    category: "Lecture Notes",
    department: "CSE",
    semester: "2nd Semester",
    description: "Complete lecture notes for Digital Logic Design, including number systems, logic gates, Boolean algebra and circuits."
  },
  {
    id: 2,
    title: "Structured Programming Notes",
    courseCode: "CSE 121",
    category: "Lecture Notes",
    department: "CSE",
    semester: "1st Semester",
    description: "Study materials covering C programming, variables, loops, arrays, functions and basic programming concepts."
  },
  {
    id: 3,
    title: "Operating System Questions",
    courseCode: "CSE 321",
    category: "Previous Questions",
    department: "CSE",
    semester: "4th Semester",
    description: "Previous examination questions for Operating Systems to help students prepare for exams."
  },
  {
    id: 4,
    title: "Database Lab Report",
    courseCode: "CSE 331",
    category: "Lab Reports",
    department: "CSE",
    semester: "5th Semester",
    description: "Database Management System lab report with SQL queries and practical examples."
  },
  {
    id: 5,
    title: "Computer Networks Notes",
    courseCode: "CSE 411",
    category: "Study Materials",
    department: "CSE",
    semester: "6th Semester",
    description: "Important study materials about computer networks, protocols and network architecture."
  },
  {
    id: 6,
    title: "Mathematics Previous Questions",
    courseCode: "EEE 101",
    category: "Previous Questions",
    department: "EEE",
    semester: "1st Semester",
    description: "Previous exam questions for mathematics practice and exam preparation."
  }
];

const categories = [
  { name: "Lecture Notes", icon: "📘" },
  { name: "Previous Questions", icon: "📝" },
  { name: "Lab Reports", icon: "💻" },
  { name: "Study Materials", icon: "📚" }
];

function App() {
  const [resourceList, setResourceList] = useState(resources);
  const [activePage, setActivePage] = useState("Home");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedDepartment, setSelectedDepartment] = useState("All");
  const [selectedSemester, setSelectedSemester] = useState("All");
  const [selectedResource, setSelectedResource] = useState(null);

  const [bookmarkedResources, setBookmarkedResources] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("notenestBookmarks")) || [];
    } catch {
      return [];
    }
  });

  const [showLogin, setShowLogin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showUserDetails, setShowUserDetails] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadCategory, setUploadCategory] = useState("Lecture Notes");
  const [uploadDepartment, setUploadDepartment] = useState("CSE");
  const [uploadSemester, setUploadSemester] = useState("1st Semester");
  const [uploadFile, setUploadFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [commentMessage, setCommentMessage] = useState("");
  const [isCommentLoading, setIsCommentLoading] = useState(false);

  const loadResources = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/resources");
      const data = await response.json();

      if (response.ok && Array.isArray(data)) {
        const databaseResources = data.map((resource) => ({
          id: resource._id || resource.id || resource.resource_id,
          title: resource.title || "Untitled Resource",
          courseCode: resource.courseCode || resource.course_code || "",
          category: resource.category || resource.category_name || "Study Materials",
          department: resource.department || "CSE",
          semester: resource.semester || "",
          description: resource.description || "",
          filePath: resource.filePath || resource.file_path || "",
          originalFileName: resource.originalFileName || resource.original_file_name || "",
          uploadedBy:
            resource.uploadedBy?.name ||
            resource.uploadedBy ||
            resource.uploaded_by?.name ||
            resource.uploaded_by ||
            "",
          likesCount: resource.likesCount ?? resource.likes_count ?? 0,
          commentsCount: resource.commentsCount ?? resource.comments_count ?? 0,
          createdAt: resource.createdAt || resource.created_at || ""
        }));

        setResourceList([...databaseResources, ...resources]);
      }
    } catch (error) {
      console.error("Failed to load resources:", error);
    }
  };

  useEffect(() => {
    loadResources();
  }, []);

  useEffect(() => {
    const savedUser =
      localStorage.getItem("user") ||
      sessionStorage.getItem("user");

    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("user");
        localStorage.removeItem("token");
        sessionStorage.removeItem("user");
        sessionStorage.removeItem("token");
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      "notenestBookmarks",
      JSON.stringify(bookmarkedResources)
    );
  }, [bookmarkedResources]);

  useEffect(() => {
    if (!selectedResource) {
      setComments([]);
      setCommentText("");
      setCommentMessage("");
      return;
    }

    const resourceId = String(selectedResource.id);

    if (!/^[0-9a-fA-F]{24}$/.test(resourceId)) {
      setComments([]);
      return;
    }

    const loadComments = async () => {
      try {
        setCommentMessage("");

        const response = await fetch(
          `http://localhost:5000/api/resources/${resourceId}/comments`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load comments.");
        }

        setComments(data.comments || []);
      } catch (error) {
        setCommentMessage(error.message);
      }
    };

    loadComments();
  }, [selectedResource?.id]);

  const handleLogin = (user) => {
    setCurrentUser(user);
    setShowLogin(false);
    setShowUserDetails(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    setCurrentUser(null);
    setShowLogoutConfirm(false);
    setShowUserDetails(false);

    setUploadMessage("");
    setCommentMessage("");
    setSelectedResource(null);
    setActivePage("Home");
  };

  const handleResourceUpload = async (event) => {
    event.preventDefault();

    if (!currentUser) {
      setShowLogin(true);
      return;
    }

    if (!uploadFile) {
      setUploadMessage("Please choose a file first.");
      return;
    }

    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) {
      setUploadMessage("Please login again before uploading.");
      setShowLogin(true);
      return;
    }

    const formData = new FormData();

    formData.append("title", uploadTitle);
    formData.append("description", uploadDescription);
    formData.append("category", uploadCategory);
    formData.append("department", uploadDepartment);
    formData.append("semester", uploadSemester);
    formData.append("resourceFile", uploadFile);

    try {
      setIsUploading(true);
      setUploadMessage("");

      const response = await fetch(
        "http://localhost:5000/api/resources/upload",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Resource upload failed.");
      }

      setUploadMessage("Resource uploaded successfully!");

      setUploadTitle("");
      setUploadDescription("");
      setUploadCategory("Lecture Notes");
      setUploadDepartment(currentUser.department || "CSE");
      setUploadSemester("1st Semester");
      setUploadFile(null);

      const fileInput = document.getElementById("resource-file-input");

      if (fileInput) {
        fileInput.value = "";
      }

      await loadResources();
    } catch (error) {
      setUploadMessage(error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const toggleBookmark = (id) => {
    setBookmarkedResources((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();

    if (!currentUser) {
      setCommentMessage("Please login to write a comment.");
      setShowLogin(true);
      return;
    }

    if (!commentText.trim()) {
      setCommentMessage("Please write a comment first.");
      return;
    }

    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) {
      setCommentMessage("Please login again.");
      setShowLogin(true);
      return;
    }

    try {
      setIsCommentLoading(true);
      setCommentMessage("");

      const response = await fetch(
        `http://localhost:5000/api/resources/${selectedResource.id}/comments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            text: commentText
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to post comment.");
      }

      setComments((previous) => [
        data.comment,
        ...previous
      ]);

      setCommentText("");
      setCommentMessage("Comment added successfully!");

      setResourceList((previous) =>
        previous.map((resource) =>
          resource.id === selectedResource.id
            ? {
                ...resource,
                commentsCount: (resource.commentsCount || 0) + 1
              }
            : resource
        )
      );

      setSelectedResource((previous) => ({
        ...previous,
        commentsCount: (previous.commentsCount || 0) + 1
      }));
    } catch (error) {
      setCommentMessage(error.message);
    } finally {
      setIsCommentLoading(false);
    }
  };

  const filteredResources = resourceList.filter((resource) => {
    const title = (resource.title || "").toLowerCase();
    const courseCode = (resource.courseCode || "").toLowerCase();
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      title.includes(search) || courseCode.includes(search);

    const matchesCategory =
      selectedCategory === "All" ||
      resource.category === selectedCategory;

    const matchesDepartment =
      selectedDepartment === "All" ||
      resource.department === selectedDepartment;

    const matchesSemester =
      selectedSemester === "All" ||
      resource.semester === selectedSemester;

    const matchesBookmark =
      activePage !== "Saved" ||
      bookmarkedResources.includes(resource.id);

    return (
      matchesSearch &&
      matchesCategory &&
      matchesDepartment &&
      matchesSemester &&
      matchesBookmark
    );
  });

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedCategory("All");
    setSelectedDepartment("All");
    setSelectedSemester("All");
  };

  const navigate = (page) => {
    setActivePage(page);

    if (page === "Categories") {
      setSelectedCategory("All");
    }

    if (page === "Saved") {
      clearFilters();
    }

    const sectionIds = {
      Home: "home",
      Resources: "resources",
      Saved: "resources",
      Categories: "categories",
      About: "about"
    };

    if (sectionIds[page]) {
      setTimeout(() => {
        document.getElementById(sectionIds[page])?.scrollIntoView({
          behavior: "smooth"
        });
      }, 0);
    }
  };

  const selectCategory = (category) => {
    setSelectedCategory(category);
    setActivePage("Resources");

    setTimeout(() => {
      document.getElementById("resources")?.scrollIntoView({
        behavior: "smooth"
      });
    }, 0);
  };

  const isSavedPage = activePage === "Saved";

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-icon">N</span>
          <span>NoteNest</span>
        </div>

        <p className="sidebar-label">MENU</p>

        <nav className="sidebar-nav">
          <button
            className={activePage === "Home" ? "nav-item active" : "nav-item"}
            onClick={() => navigate("Home")}
          >
            <span>⌂</span> Home
          </button>

          <button
            className={activePage === "Resources" ? "nav-item active" : "nav-item"}
            onClick={() => navigate("Resources")}
          >
            <span>▤</span> Explore Resources
          </button>

          <button
            className={activePage === "Categories" ? "nav-item active" : "nav-item"}
            onClick={() => navigate("Categories")}
          >
            <span>▦</span> Categories
          </button>

          <button
            className={activePage === "Saved" ? "nav-item active" : "nav-item"}
            onClick={() => navigate("Saved")}
          >
            <span>♡</span> Saved
            <span className="saved-count">
              {bookmarkedResources.length}
            </span>
          </button>

          <button
            className={activePage === "About" ? "nav-item active" : "nav-item"}
            onClick={() => navigate("About")}
          >
            <span>ⓘ</span> About
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span>📖</span>
            <h4>Keep Learning!</h4>
            <p>Your academic journey starts here.</p>
          </div>
          <p>© 2026 NoteNest</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-header">
          <div>
            <p className="header-subtitle">ACADEMIC RESOURCE PLATFORM</p>
            <h2>{activePage === "Resources" ? "Explore Resources" : activePage}</h2>
          </div>

          <div className="header-user">
            {currentUser ? (
              <div className="user-profile-container">
                <button
                  type="button"
                  className="user-icon"
                  onClick={() => setShowUserDetails((previous) => !previous)}
                  aria-label="Open student profile"
                  aria-expanded={showUserDetails}
                  title="View Profile"
                >
                  👩🏻‍🎓
                </button>

                {showUserDetails && (
                  <>
                    <button
                      type="button"
                      className="profile-popup-backdrop"
                      aria-label="Close profile popup"
                      onClick={() => setShowUserDetails(false)}
                    />

                    <div className="user-profile-popup">
                      <div className="profile-popup-header">
                        <div className="profile-popup-icon">👩🏻‍🎓</div>

                        <div className="profile-popup-heading">
                          <h3>{currentUser.name || "Student"}</h3>
                          <p>Student Account</p>
                        </div>

                        <button
                          type="button"
                          className="profile-popup-close"
                          onClick={() => setShowUserDetails(false)}
                          aria-label="Close"
                        >
                          ×
                        </button>
                      </div>

                      <div className="profile-popup-details">
                        <div className="profile-detail-item">
                          <span>Student ID</span>
                          <p>
                            {currentUser.student_id ||
                              currentUser.studentId ||
                              currentUser.studentID ||
                              "Not available"}
                          </p>
                        </div>

                        <div className="profile-detail-item">
                          <span>Email Address</span>
                          <p>{currentUser.email || "Not available"}</p>
                        </div>

                        <div className="profile-detail-item">
                          <span>Department</span>
                          <p>{currentUser.department || "Not available"}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="popup-logout-button"
                        onClick={() => {
                          setShowUserDetails(false);
                          setShowLogoutConfirm(true);
                        }}
                      >
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                className="primary-button"
                onClick={() => setShowLogin(true)}
              >
                Student Login
              </button>
            )}
          </div>
        </header>

        {activePage === "Home" && (
          <>
            <section className="hero" id="home">
              <div className="hero-content">
                <span className="hero-label">YOUR LEARNING SPACE</span>

                <h1>
                  Find Your Study
                  <br />
                  Materials <span>With Ease.</span>
                </h1>

                <p>
                  Discover lecture notes, previous questions, lab reports
                  and other academic resources in one place.
                </p>

                <button
                  className="primary-button"
                  onClick={() => navigate("Resources")}
                >
                  Explore Resources →
                </button>
              </div>

              <div className="hero-illustration">
                <div className="illustration-card">
                  <div className="book-emoji">📚</div>
                  <h3>Learn. Share. Grow.</h3>
                  <p>Everything you need for your studies.</p>
                  <div className="illustration-line"></div>
                  <div className="illustration-line short"></div>
                </div>
              </div>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon blue">📄</div>
                <div>
                  <h3>{resourceList.length}</h3>
                  <p>Total Resources</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon purple">📂</div>
                <div>
                  <h3>{categories.length}</h3>
                  <p>Categories</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon pink">♡</div>
                <div>
                  <h3>{bookmarkedResources.length}</h3>
                  <p>Saved Resources</p>
                </div>
              </div>
            </section>

            <section className="content-section" id="home-categories">
              <div className="section-title">
                <div>
                  <span className="section-label">BROWSE MATERIALS</span>
                  <h2>Explore Categories</h2>
                  <p>Choose a category to find your study materials.</p>
                </div>
              </div>

              <div className="category-grid">
                {categories.map((category) => (
                  <button
                    className="category-card"
                    key={category.name}
                    onClick={() => selectCategory(category.name)}
                  >
                    <span className="category-icon">{category.icon}</span>
                    <h3>{category.name}</h3>
                    <span>Explore →</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {activePage === "Categories" && (
          <section className="content-section" id="categories">
            <div className="section-title">
              <div>
                <span className="section-label">BROWSE MATERIALS</span>
                <h2>Explore Categories</h2>
                <p>Choose a category to find your study materials.</p>
              </div>
            </div>

            <div className="category-grid">
              {categories.map((category) => (
                <button
                  className="category-card"
                  key={category.name}
                  onClick={() => selectCategory(category.name)}
                >
                  <span className="category-icon">{category.icon}</span>
                  <h3>{category.name}</h3>
                  <span>Explore →</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {(activePage === "Resources" ||
          activePage === "Saved" ||
          activePage === "Home") && (
          <section className="content-section" id="resources">
            <div className="section-title">
              <div>
                <span className="section-label">STUDY MATERIALS</span>
                <h2>
                  {isSavedPage ? "Your Saved Resources" : "Explore Resources"}
                </h2>
                <p>
                  {isSavedPage
                    ? "All your bookmarked academic materials in one place."
                    : "Find the right materials for your academic journey."}
                </p>
              </div>
            </div>

            {!isSavedPage && (
              <div className="upload-panel">
                <div className="upload-panel-heading">
                  <div>
                    <span className="section-label">CONTRIBUTE TO NOTENEST</span>
                    <h3>Share a Study Resource</h3>
                    <p>
                      Upload notes, previous questions, lab reports or study materials.
                    </p>
                  </div>
                  <span className="upload-panel-icon">☁️</span>
                </div>

                {currentUser ? (
                  <form className="upload-form" onSubmit={handleResourceUpload}>
                    <div className="upload-grid">
                      <label className="upload-field">
                        Resource Title
                        <input
                          type="text"
                          value={uploadTitle}
                          onChange={(e) => setUploadTitle(e.target.value)}
                          placeholder="Enter resource title"
                          required
                        />
                      </label>

                      <label className="upload-field">
                        Category
                        <select
                          value={uploadCategory}
                          onChange={(e) => setUploadCategory(e.target.value)}
                          required
                        >
                          {categories.map((category) => (
                            <option key={category.name} value={category.name}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="upload-field">
                        Department
                        <select
                          value={uploadDepartment}
                          onChange={(e) => setUploadDepartment(e.target.value)}
                        >
                          <option value="CSE">CSE</option>
                          <option value="EEE">EEE</option>
                        </select>
                      </label>

                      <label className="upload-field">
                        Semester
                        <select
                          value={uploadSemester}
                          onChange={(e) => setUploadSemester(e.target.value)}
                        >
                          <option value="1st Semester">1st Semester</option>
                          <option value="2nd Semester">2nd Semester</option>
                          <option value="3rd Semester">3rd Semester</option>
                          <option value="4th Semester">4th Semester</option>
                          <option value="5th Semester">5th Semester</option>
                          <option value="6th Semester">6th Semester</option>
                          <option value="7th Semester">7th Semester</option>
                          <option value="8th Semester">8th Semester</option>
                        </select>
                      </label>
                    </div>

                    <label className="upload-field">
                      Description
                      <textarea
                        value={uploadDescription}
                        onChange={(e) => setUploadDescription(e.target.value)}
                        placeholder="Write a short description"
                        rows="3"
                      />
                    </label>

                    <label className="upload-field">
                      Choose File
                      <input
                        id="resource-file-input"
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
                        onChange={(e) => setUploadFile(e.target.files[0] || null)}
                        required
                      />
                      <small>
                        PDF, DOC, DOCX, PPT, PPTX, JPG or PNG. Maximum 20 MB.
                      </small>
                    </label>

                    <button
                      className="primary-button"
                      type="submit"
                      disabled={isUploading}
                    >
                      {isUploading ? "Uploading..." : "Upload Resource"}
                    </button>

                    {uploadMessage && (
                      <p className="upload-message" role="status">
                        {uploadMessage}
                      </p>
                    )}
                  </form>
                ) : (
                  <div className="upload-login-prompt">
                    <p>Please login to share your academic resources.</p>
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => setShowLogin(true)}
                    >
                      Login to Upload
                    </button>
                  </div>
                )}
              </div>
            )}

            {isSavedPage && (
              <div className="saved-page-intro">
                <p>You have saved {filteredResources.length} resources.</p>
              </div>
            )}

            <div className="filter-container">
              <input
                type="text"
                placeholder="Search by name or course code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="All">All Categories</option>
                {categories.map((category) => (
                  <option key={category.name} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
              >
                <option value="All">All Departments</option>
                <option value="CSE">CSE</option>
                <option value="EEE">EEE</option>
              </select>

              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
              >
                <option value="All">All Semesters</option>
                <option value="1st Semester">1st Semester</option>
                <option value="2nd Semester">2nd Semester</option>
                <option value="3rd Semester">3rd Semester</option>
                <option value="4th Semester">4th Semester</option>
                <option value="5th Semester">5th Semester</option>
                <option value="6th Semester">6th Semester</option>
                <option value="7th Semester">7th Semester</option>
                <option value="8th Semester">8th Semester</option>
              </select>

              <button className="clear-button" onClick={clearFilters}>
                Clear
              </button>
            </div>

            <div className="resource-info">
              <p>{filteredResources.length} resources found</p>
              <p>{bookmarkedResources.length} saved</p>
            </div>

            <div className="resource-grid">
              {filteredResources.length > 0 ? (
                filteredResources.map((resource) => (
                  <div className="resource-card" key={resource.id}>
                    <div className="resource-card-top">
                      <div className="resource-icon">📄</div>

                      <button
                        className={
                          bookmarkedResources.includes(resource.id)
                            ? "bookmark-button bookmarked"
                            : "bookmark-button"
                        }
                        onClick={() => toggleBookmark(resource.id)}
                      >
                        {bookmarkedResources.includes(resource.id) ? "♥" : "♡"}
                      </button>
                    </div>

                    <span className="resource-category">
                      {resource.category}
                    </span>

                    <h3>{resource.title}</h3>

                    {resource.courseCode && (
                      <p className="course-code">{resource.courseCode}</p>
                    )}

                    <p>{resource.department} · {resource.semester}</p>

                    <p className="resource-comment-count">
                      💬 {resource.commentsCount || 0} Comments
                    </p>

                    <button
                      className="details-button"
                      onClick={() => setSelectedResource(resource)}
                    >
                      View Details →
                    </button>

                    {resource.filePath && (
                      <a
                        className="download-button"
                        href={`http://localhost:5000/api/resources/${resource.id}/download`}
                      >
                        Download Resource ↓
                      </a>
                    )}
                  </div>
                ))
              ) : (
                <div className="no-results">
                  <h3>
                    {isSavedPage ? "No Saved Resources Yet" : "No Resources Found"}
                  </h3>
                  <p>
                    {isSavedPage
                      ? "Bookmark a resource to see it here."
                      : "Try another search or change your filters."}
                  </p>
                  <button className="clear-button" onClick={clearFilters}>
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {activePage === "About" && (
          <section className="about-section" id="about">
            <span className="section-label">ABOUT OUR PLATFORM</span>
            <h2>About NoteNest</h2>

            <p>
              NoteNest is a smart academic resource sharing platform
              designed for university students. It helps students find,
              share and access lecture notes, previous questions,
              lab reports and other educational materials in one place.
            </p>

            <div className="about-features">
              <div>📚 Easy Resource Access</div>
              <div>🔖 Save Important Materials</div>
              <div>🎓 Student Focused Platform</div>
            </div>
          </section>
        )}

        {activePage === "Home" && (
          <>
            <section className="about-section" id="about">
              <span className="section-label">ABOUT OUR PLATFORM</span>
              <h2>About NoteNest</h2>

              <p>
                NoteNest is a smart academic resource sharing platform
                designed for university students. It helps students find,
                share and access lecture notes, previous questions,
                lab reports and other educational materials in one place.
              </p>

              <div className="about-features">
                <div>📚 Easy Resource Access</div>
                <div>🔖 Save Important Materials</div>
                <div>🎓 Student Focused Platform</div>
              </div>
            </section>

            <footer className="footer">
              <h2>NoteNest</h2>
              <p>Your Academic Resources, All in One Place.</p>
              <p>© 2026 NoteNest. All rights reserved.</p>
            </footer>
          </>
        )}
      </main>

      {selectedResource && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedResource(null)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedResource(null)}
            >
              ×
            </button>

            <span className="section-label">RESOURCE DETAILS</span>
            <h2>{selectedResource.title}</h2>

            <p>
              <strong>Course Code:</strong>{" "}
              {selectedResource.courseCode || "Not specified"}
            </p>

            <p>
              <strong>Category:</strong> {selectedResource.category}
            </p>

            <p>
              <strong>Department:</strong> {selectedResource.department}
            </p>

            <p>
              <strong>Semester:</strong> {selectedResource.semester}
            </p>

            <p>{selectedResource.description}</p>

            {selectedResource.uploadedBy && (
              <p>
                <strong>Uploaded by:</strong> {selectedResource.uploadedBy}
              </p>
            )}

            {selectedResource.filePath && (
              <a
                className="download-button"
                href={`http://localhost:5000/api/resources/${selectedResource.id}/download`}
              >
                Download Resource ↓
              </a>
            )}

            <button
              className="bookmark-button modal-bookmark"
              onClick={() => toggleBookmark(selectedResource.id)}
            >
              {bookmarkedResources.includes(selectedResource.id)
                ? "♥ Saved"
                : "♡ Bookmark"}
            </button>

            <div className="comment-section">
              <div className="comment-heading">
                <h3>Comments</h3>
                <span>{comments.length} comments</span>
              </div>

              {/^[0-9a-fA-F]{24}$/.test(String(selectedResource.id)) ? (
                <>
                  <form
                    className="comment-form"
                    onSubmit={handleCommentSubmit}
                  >
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        currentUser
                          ? "Write your comment..."
                          : "Login to write a comment..."
                      }
                      rows="3"
                    />

                    <button
                      className="primary-button"
                      type="submit"
                      disabled={isCommentLoading}
                    >
                      {isCommentLoading ? "Posting..." : "Post Comment"}
                    </button>
                  </form>

                  {commentMessage && (
                    <p className="comment-message" role="status">
                      {commentMessage}
                    </p>
                  )}

                  <div className="comment-list">
                    {comments.length > 0 ? (
                      comments.map((comment) => (
                        <div className="comment-item" key={comment._id}>
                          <div className="comment-avatar">
                            {comment.user?.name
                              ? comment.user.name.charAt(0).toUpperCase()
                              : "S"}
                          </div>

                          <div className="comment-body">
                            <h4>{comment.user?.name || "Student"}</h4>
                            <p>{comment.text}</p>
                            <small>
                              {comment.createdAt
                                ? new Date(comment.createdAt).toLocaleString()
                                : ""}
                            </small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="no-comments">
                        No comments yet. Be the first to comment!
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p className="no-comments">
                  Comments are available for uploaded resources.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {showLogoutConfirm && (
        <div
          className="modal-overlay logout-overlay"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            className="logout-confirm-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="logout-confirm-icon">👋</div>

            <h2>Confirm Logout</h2>

            <p>
              Are you sure you want to logout from your NoteNest account?
            </p>

            <div className="logout-confirm-actions">
              <button
                className="logout-cancel-button"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>

              <button
                className="logout-confirm-button"
                onClick={handleLogout}
              >
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {showLogin && (
        <StudentLogin
          onClose={() => setShowLogin(false)}
          onLogin={handleLogin}
        />
      )}
    </div>
  );
}

export default App;
