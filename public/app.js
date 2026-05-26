function savedUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch (error) {
    return null;
  }
}

function roleName(role) {
  if (role === "admin") return "System Administrator";
  if (role === "owner") return "Store Owner";
  return "Normal User";
}

async function sendApi(url, method, body, token) {
  const options = {
    method: method || "GET",
    headers: {}
  };

  if (body) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  if (token) {
    options.headers.Authorization = "Bearer " + token;
  }

  const response = await fetch(url, options);
  let data = {};

  try {
    data = await response.json();
  } catch (error) {}

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function App() {
  const [user, setUser] = React.useState(savedUser());
  const [token, setToken] = React.useState(localStorage.getItem("token") || "");
  const [page, setPage] = React.useState("dashboard");
  const [authPage, setAuthPage] = React.useState("login");
  const [message, setMessage] = React.useState("");

  function api(url, method, body) {
    return sendApi(url, method, body, token);
  }

  function afterLogin(data) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);

    if (data.user.role === "normal") {
      setPage("stores");
    } else {
      setPage("dashboard");
    }
  }

  async function logout() {
    try {
      await api("/api/logout", "POST");
    } catch (error) {}

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setAuthPage("login");
    setMessage("");
  }

  let content = null;

  if (!user) {
    content = (
      <div>
        <TopBar user={user} logout={logout} />
        <div className="auth-page">
          <div className="panel auth-box">
            {message && <div className="message">{message}</div>}
            {authPage === "login" ? (
              <LoginForm
                afterLogin={afterLogin}
                setMessage={setMessage}
                goSignup={() => setAuthPage("signup")}
              />
            ) : (
              <SignupForm
                setMessage={setMessage}
                goLogin={() => setAuthPage("login")}
              />
            )}
          </div>
        </div>
      </div>
    );
  } else {
    content = (
      <div>
        <TopBar user={user} logout={logout} />
        <div className="app-shell">
          <SideBar user={user} page={page} setPage={setPage} />
          <main className="main">
            {message && <div className="message">{message}</div>}
            {user.role === "admin" && (
              <AdminPages page={page} api={api} setMessage={setMessage} />
            )}
            {user.role === "normal" && (
              <NormalPages page={page} api={api} setMessage={setMessage} />
            )}
            {user.role === "owner" && (
              <OwnerPages page={page} api={api} setMessage={setMessage} />
            )}
          </main>
        </div>
      </div>
    );
  }

  return content;
}

function TopBar(props) {
  return (
    <header className="topbar">
      <div className="brand">Store Rating App</div>
      {props.user && (
        <div className="user-area">
          <span>{props.user.name}</span>
          <span className="role-text">{roleName(props.user.role)}</span>
          <button className="danger" onClick={props.logout}>
            Logout
          </button>
        </div>
      )}
    </header>
  );
}

function SideBar(props) {
  const buttons = [];

  if (props.user.role === "admin") {
    buttons.push(["dashboard", "Dashboard"]);
    buttons.push(["users", "Users"]);
    buttons.push(["stores", "Stores"]);
    buttons.push(["addUser", "Add User"]);
    buttons.push(["addStore", "Add Store"]);
  }

  if (props.user.role === "normal") {
    buttons.push(["stores", "Stores"]);
    buttons.push(["password", "Password"]);
  }

  if (props.user.role === "owner") {
    buttons.push(["dashboard", "Dashboard"]);
    buttons.push(["password", "Password"]);
  }

  return (
    <nav className="sidebar">
      {buttons.map(function (item) {
        return (
          <button
            key={item[0]}
            className={props.page === item[0] ? "active" : ""}
            onClick={() => props.setPage(item[0])}
          >
            {item[1]}
          </button>
        );
      })}
    </nav>
  );
}

function LoginForm(props) {
  const [form, setForm] = React.useState({ email: "", password: "" });

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    props.setMessage("");

    try {
      const data = await sendApi("/api/login", "POST", form);
      props.afterLogin(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <form onSubmit={submit}>
      <h1 className="page-title">Login</h1>
      <div className="form-row">
        <label>Email</label>
        <input name="email" type="email" value={form.email} onChange={change} required />
      </div>
      <div className="form-row">
        <label>Password</label>
        <input
          name="password"
          type="password"
          value={form.password}
          onChange={change}
          required
        />
      </div>
      <div className="actions">
        <button>Login</button>
        <button type="button" className="secondary" onClick={props.goSignup}>
          Signup
        </button>
      </div>
    </form>
  );
}

function SignupForm(props) {
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    address: "",
    password: ""
  });

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    props.setMessage("");

    try {
      await sendApi("/api/signup", "POST", form);
      props.setMessage("Signup successful. Please login.");
      props.goLogin();
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <form onSubmit={submit}>
      <h1 className="page-title">Signup</h1>
      <div className="form-row">
        <label>Name</label>
        <input
          name="name"
          value={form.name}
          onChange={change}
          minLength="20"
          maxLength="60"
          required
        />
      </div>
      <div className="form-row">
        <label>Email</label>
        <input name="email" type="email" value={form.email} onChange={change} required />
      </div>
      <div className="form-row">
        <label>Address</label>
        <textarea
          name="address"
          value={form.address}
          onChange={change}
          maxLength="400"
          required
        ></textarea>
      </div>
      <div className="form-row">
        <label>Password</label>
        <input
          name="password"
          type="password"
          value={form.password}
          onChange={change}
          minLength="8"
          maxLength="16"
          required
        />
      </div>
      <div className="actions">
        <button>Signup</button>
        <button type="button" className="secondary" onClick={props.goLogin}>
          Login
        </button>
      </div>
    </form>
  );
}

function AdminPages(props) {
  if (props.page === "users") {
    return <AdminUsers api={props.api} setMessage={props.setMessage} />;
  }

  if (props.page === "stores") {
    return <AdminStores api={props.api} setMessage={props.setMessage} />;
  }

  if (props.page === "addUser") {
    return <AdminAddUser api={props.api} setMessage={props.setMessage} />;
  }

  if (props.page === "addStore") {
    return <AdminAddStore api={props.api} setMessage={props.setMessage} />;
  }

  return <AdminDashboard api={props.api} setMessage={props.setMessage} />;
}

function AdminDashboard(props) {
  const [stats, setStats] = React.useState({ users: 0, stores: 0, ratings: 0 });

  React.useEffect(function () {
    load();
  }, []);

  async function load() {
    try {
      const data = await props.api("/api/admin/dashboard");
      setStats(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Admin Dashboard</h1>
      <div className="stats">
        <div className="stat-box">
          <div>Total Users</div>
          <div className="stat-number">{stats.users}</div>
        </div>
        <div className="stat-box">
          <div>Total Stores</div>
          <div className="stat-number">{stats.stores}</div>
        </div>
        <div className="stat-box">
          <div>Total Ratings</div>
          <div className="stat-number">{stats.ratings}</div>
        </div>
      </div>
    </div>
  );
}

function AdminAddUser(props) {
  const emptyForm = {
    name: "",
    email: "",
    address: "",
    password: "",
    role: "normal"
  };
  const [form, setForm] = React.useState(emptyForm);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    props.setMessage("");

    try {
      await props.api("/api/admin/users", "POST", form);
      setForm(emptyForm);
      props.setMessage("User added");
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Add User</h1>
      <form className="panel" onSubmit={submit}>
        <div className="form-grid">
          <div>
            <label>Name</label>
            <input
              name="name"
              value={form.name}
              onChange={change}
              minLength="20"
              maxLength="60"
              required
            />
          </div>
          <div>
            <label>Email</label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              required
            />
          </div>
          <div>
            <label>Password</label>
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={change}
              minLength="8"
              maxLength="16"
              required
            />
          </div>
          <div>
            <label>Role</label>
            <select name="role" value={form.role} onChange={change}>
              <option value="normal">Normal User</option>
              <option value="admin">System Administrator</option>
              <option value="owner">Store Owner</option>
            </select>
          </div>
          <div className="full">
            <label>Address</label>
            <textarea
              name="address"
              value={form.address}
              onChange={change}
              maxLength="400"
              required
            ></textarea>
          </div>
        </div>
        <div className="actions">
          <button>Add User</button>
        </div>
      </form>
    </div>
  );
}

function AdminAddStore(props) {
  const emptyForm = {
    name: "",
    email: "",
    address: "",
    ownerId: ""
  };
  const [form, setForm] = React.useState(emptyForm);
  const [owners, setOwners] = React.useState([]);

  React.useEffect(function () {
    loadOwners();
  }, []);

  async function loadOwners() {
    try {
      const data = await props.api("/api/admin/users?role=owner");
      setOwners(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    props.setMessage("");

    try {
      await props.api("/api/admin/stores", "POST", form);
      setForm(emptyForm);
      props.setMessage("Store added");
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Add Store</h1>
      <form className="panel" onSubmit={submit}>
        <div className="form-grid">
          <div>
            <label>Name</label>
            <input
              name="name"
              value={form.name}
              onChange={change}
              minLength="20"
              maxLength="60"
              required
            />
          </div>
          <div>
            <label>Email</label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              required
            />
          </div>
          <div>
            <label>Store Owner</label>
            <select name="ownerId" value={form.ownerId} onChange={change}>
              <option value="">No owner</option>
              {owners.map(function (owner) {
                return (
                  <option key={owner.id} value={owner.id}>
                    {owner.name}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="full">
            <label>Address</label>
            <textarea
              name="address"
              value={form.address}
              onChange={change}
              maxLength="400"
              required
            ></textarea>
          </div>
        </div>
        <div className="actions">
          <button>Add Store</button>
        </div>
      </form>
    </div>
  );
}

function SortHeader(props) {
  let sign = "";

  if (props.sortBy === props.name) {
    sign = props.sortOrder === "asc" ? " up" : " down";
  }

  return (
    <button onClick={() => props.changeSort(props.name)}>
      {props.label}
      {sign}
    </button>
  );
}

function AdminUsers(props) {
  const [users, setUsers] = React.useState([]);
  const [detail, setDetail] = React.useState(null);
  const [filters, setFilters] = React.useState({
    name: "",
    email: "",
    address: "",
    role: ""
  });
  const [sortBy, setSortBy] = React.useState("name");
  const [sortOrder, setSortOrder] = React.useState("asc");

  React.useEffect(
    function () {
      load();
    },
    [sortBy, sortOrder]
  );

  function change(event) {
    setFilters({ ...filters, [event.target.name]: event.target.value });
  }

  function changeSort(name) {
    if (sortBy === name) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(name);
      setSortOrder("asc");
    }
  }

  async function load() {
    props.setMessage("");

    try {
      const params = new URLSearchParams(filters);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      const data = await props.api("/api/admin/users?" + params.toString());
      setUsers(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  async function showDetail(id) {
    try {
      const data = await props.api("/api/admin/users/" + id);
      setDetail(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Users</h1>
      <div className="panel">
        <div className="filters">
          <div>
            <label>Name</label>
            <input name="name" value={filters.name} onChange={change} />
          </div>
          <div>
            <label>Email</label>
            <input name="email" value={filters.email} onChange={change} />
          </div>
          <div>
            <label>Address</label>
            <input name="address" value={filters.address} onChange={change} />
          </div>
          <div>
            <label>Role</label>
            <select name="role" value={filters.role} onChange={change}>
              <option value="">All</option>
              <option value="normal">Normal User</option>
              <option value="admin">System Administrator</option>
              <option value="owner">Store Owner</option>
            </select>
          </div>
        </div>
        <div className="actions">
          <button onClick={load}>Apply Filters</button>
        </div>
      </div>

      {detail && (
        <div className="panel">
          <h2 className="section-title">User Details</h2>
          <p>
            <b>Name:</b> {detail.name}
          </p>
          <p>
            <b>Email:</b> {detail.email}
          </p>
          <p>
            <b>Address:</b> {detail.address}
          </p>
          <p>
            <b>Role:</b> {roleName(detail.role)}
          </p>
          {detail.role === "owner" && (
            <p>
              <b>Rating:</b> {detail.rating}
            </p>
          )}
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>
                <SortHeader
                  name="name"
                  label="Name"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="email"
                  label="Email"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="address"
                  label="Address"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="role"
                  label="Role"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>Rating</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map(function (user) {
              return (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.address}</td>
                  <td>{roleName(user.role)}</td>
                  <td>{user.role === "owner" ? user.rating : "-"}</td>
                  <td>
                    <button className="secondary" onClick={() => showDetail(user.id)}>
                      View
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminStores(props) {
  const [stores, setStores] = React.useState([]);
  const [filters, setFilters] = React.useState({ name: "", email: "", address: "" });
  const [sortBy, setSortBy] = React.useState("name");
  const [sortOrder, setSortOrder] = React.useState("asc");

  React.useEffect(
    function () {
      load();
    },
    [sortBy, sortOrder]
  );

  function change(event) {
    setFilters({ ...filters, [event.target.name]: event.target.value });
  }

  function changeSort(name) {
    if (sortBy === name) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(name);
      setSortOrder("asc");
    }
  }

  async function load() {
    props.setMessage("");

    try {
      const params = new URLSearchParams(filters);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      const data = await props.api("/api/admin/stores?" + params.toString());
      setStores(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Stores</h1>
      <div className="panel">
        <div className="filters">
          <div>
            <label>Name</label>
            <input name="name" value={filters.name} onChange={change} />
          </div>
          <div>
            <label>Email</label>
            <input name="email" value={filters.email} onChange={change} />
          </div>
          <div>
            <label>Address</label>
            <input name="address" value={filters.address} onChange={change} />
          </div>
          <div>
            <button onClick={load}>Apply Filters</button>
          </div>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>
                <SortHeader
                  name="name"
                  label="Name"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="email"
                  label="Email"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="address"
                  label="Address"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>Owner</th>
              <th>
                <SortHeader
                  name="rating"
                  label="Rating"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
            </tr>
          </thead>
          <tbody>
            {stores.map(function (store) {
              return (
                <tr key={store.id}>
                  <td>{store.name}</td>
                  <td>{store.email}</td>
                  <td>{store.address}</td>
                  <td>{store.ownerName || "-"}</td>
                  <td>{store.rating}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function NormalPages(props) {
  if (props.page === "password") {
    return <PasswordPage api={props.api} setMessage={props.setMessage} />;
  }

  return <UserStores api={props.api} setMessage={props.setMessage} />;
}

function UserStores(props) {
  const [stores, setStores] = React.useState([]);
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState("name");
  const [sortOrder, setSortOrder] = React.useState("asc");

  React.useEffect(
    function () {
      load();
    },
    [sortBy, sortOrder]
  );

  function changeSort(name) {
    if (sortBy === name) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(name);
      setSortOrder("asc");
    }
  }

  async function load() {
    props.setMessage("");

    try {
      const params = new URLSearchParams();
      params.set("search", search);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      const data = await props.api("/api/stores?" + params.toString());
      setStores(data);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  async function saveRating(storeId, rating) {
    props.setMessage("");

    try {
      await props.api("/api/stores/" + storeId + "/rating", "POST", {
        rating: Number(rating)
      });
      props.setMessage("Rating saved");
      load();
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Stores</h1>
      <div className="panel">
        <div className="filters">
          <div>
            <label>Search</label>
            <input value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div>
            <button onClick={load}>Search</button>
          </div>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>
                <SortHeader
                  name="name"
                  label="Store Name"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="address"
                  label="Address"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="rating"
                  label="Overall Rating"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>
                <SortHeader
                  name="userRating"
                  label="Your Rating"
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  changeSort={changeSort}
                />
              </th>
              <th>Submit</th>
            </tr>
          </thead>
          <tbody>
            {stores.map(function (store) {
              return (
                <StoreRatingRow
                  key={store.id}
                  store={store}
                  saveRating={saveRating}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StoreRatingRow(props) {
  const [rating, setRating] = React.useState(props.store.userRating || "");

  React.useEffect(
    function () {
      setRating(props.store.userRating || "");
    },
    [props.store.userRating]
  );

  return (
    <tr>
      <td>{props.store.name}</td>
      <td>{props.store.address}</td>
      <td>{props.store.overallRating}</td>
      <td>{props.store.userRating || "-"}</td>
      <td>
        <div className="actions">
          <select
            className="small-input"
            value={rating}
            onChange={(event) => setRating(event.target.value)}
          >
            <option value="">Select</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
          </select>
          <button onClick={() => props.saveRating(props.store.id, rating)}>
            {props.store.userRating ? "Update" : "Submit"}
          </button>
        </div>
      </td>
    </tr>
  );
}

function OwnerPages(props) {
  if (props.page === "password") {
    return <PasswordPage api={props.api} setMessage={props.setMessage} />;
  }

  return <OwnerDashboard api={props.api} setMessage={props.setMessage} />;
}

function OwnerDashboard(props) {
  const [data, setData] = React.useState({
    stores: [],
    ratings: [],
    averageRating: 0
  });

  React.useEffect(function () {
    load();
  }, []);

  async function load() {
    props.setMessage("");

    try {
      const result = await props.api("/api/owner/dashboard");
      setData(result);
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Owner Dashboard</h1>
      <div className="stats">
        <div className="stat-box">
          <div>Average Rating</div>
          <div className="stat-number">{data.averageRating}</div>
        </div>
      </div>

      <div className="panel">
        <h2 className="section-title">My Stores</h2>
        {data.stores.length === 0 ? (
          <p className="muted">No stores assigned.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Address</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {data.stores.map(function (store) {
                  return (
                    <tr key={store.id}>
                      <td>{store.name}</td>
                      <td>{store.address}</td>
                      <td>{store.rating}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel">
        <h2 className="section-title">Ratings</h2>
        {data.ratings.length === 0 ? (
          <p className="muted">No ratings yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Store</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {data.ratings.map(function (rating, index) {
                  return (
                    <tr key={index}>
                      <td>{rating.userName}</td>
                      <td>{rating.userEmail}</td>
                      <td>{rating.storeName}</td>
                      <td>{rating.rating}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function PasswordPage(props) {
  const [password, setPassword] = React.useState("");

  async function submit(event) {
    event.preventDefault();
    props.setMessage("");

    try {
      await props.api("/api/password", "PUT", { password: password });
      setPassword("");
      props.setMessage("Password updated");
    } catch (error) {
      props.setMessage(error.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Change Password</h1>
      <form className="panel auth-box" onSubmit={submit}>
        <div className="form-row">
          <label>New Password</label>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength="8"
            maxLength="16"
            required
          />
        </div>
        <div className="actions">
          <button>Update Password</button>
        </div>
      </form>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
