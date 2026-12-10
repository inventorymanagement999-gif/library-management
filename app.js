
'use strict';

const $ = id => document.getElementById(id);
const key = 'libra-placement-v1';

const date = (offset = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0')
    ].join('-');
};

const seed = {
    books: [
        {
            id: 'B1',
            title: 'Clean Code',
            author: 'Robert C. Martin',
            isbn: '9780132350884',
            copies: 3
        },
        {
            id: 'B2',
            title: 'Pride and Prejudice',
            author: 'Jane Austen',
            isbn: '9780141439518',
            copies: 2
        }
    ],
    members: [
        {
            id: 'M1',
            name: 'Alex Morgan',
            email: 'alex@example.com'
        }
    ],
    loans: [
        {
            id: 'L1',
            book: 'B1',
            member: 'M1',
            issued: date(-20),
            due: date(-6),
            returned: null
        }
    ]
};

let data;

try {
    data = JSON.parse(localStorage.getItem(key)) 
        || structuredClone(seed);
} catch {
    data = structuredClone(seed);
}

let page = 'Overview';
let search = '';

const esc = value => String(value ?? '').replace(
    /[&<>"']/g,
    c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c])
);

const uid = () => crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) 
      + Math.random().toString(36).slice(2);

const active = () => data.loans.filter(l => !l.returned);

const available = book =>
    book.copies - active().filter(
        l => l.book === book.id
    ).length;

const overdue = loan =>
    !loan.returned && loan.due < date();

const title = id =>
    data.books.find(b => b.id === id)?.title
    || 'Deleted book';

const member = id =>
    data.members.find(m => m.id === id)?.name
    || 'Deleted member';

// Save data in browser

function save(message) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        $('notice').textContent = message;
    } catch {
        $('notice').textContent =
            'Browser storage unavailable. Changes are temporary.';
    }

    render();
}

// Navigation

const pages = [
    'Overview',
    'Books',
    'Members',
    'Loans & Returns',
    'Overdue'
];

function navigate(p) {
    page = p;
    search = '';
    $('notice').textContent = '';
    render();
}

function btn(label, action, id = '', cls = '') {
    return `
        <button class="${cls}"
            data-action="${action}"
            data-id="${esc(id)}">
            ${label}
        </button>
    `;
}

// Table generator

function table(headers, rows) {
    return `
        <div class="table-wrap">
            <table>
                <thead>
                    <tr>
                        ${headers.map(h =>
                            `<th scope="col">${h}</th>`
                        ).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${rows.length
                        ? rows.map(r =>
                            `<tr>${r.map(c =>
                                `<td>${c}</td>`
                            ).join('')}</tr>`
                        ).join('')
                        : `<tr>
                            <td colspan="${headers.length}">
                                No matching records.
                            </td>
                           </tr>`
                    }
                </tbody>
            </table>
        </div>
    `;
}

const matches = (...values) =>
    values.join(' ').toLowerCase()
        .includes(search.toLowerCase());

// Loan table

function loanTable(loans) {
    return table(
        ['Book', 'Member', 'Issued', 'Due', 'Status', 'Action'],
        loans.map(l => [
            esc(title(l.book)),
            esc(member(l.member)),
            esc(l.issued),
            esc(l.due),

            `<span class="tag ${overdue(l) ? 'late' : ''}">
                ${l.returned
                    ? 'Returned'
                    : overdue(l)
                    ? 'Overdue'
                    : 'Issued'}
            </span>`,

            l.returned
                ? esc(l.returned)
                : btn('Return', 'return', l.id)
        ])
    );
}

// Render dashboard and pages

function render() {
    $('heading').textContent = page;

    $('nav').innerHTML = pages.map(p => `
        <button data-page="${p}"
            class="${p === page ? 'active' : ''}">
            ${p}
        </button>
    `).join('');

    let html = '';

    if (page === 'Overview') {

        const statistics = [
            [
                'Book copies',
                data.books.reduce((a, b) => a + b.copies, 0)
            ],
            ['Members', data.members.length],
            ['Issued', active().length],
            ['Overdue', active().filter(overdue).length]
        ];

        html = `
            <div class="cards">
                ${statistics.map(([label, value]) => `
                    <div class="card">
                        <p>${label}</p>
                        <strong>${value}</strong>
                    </div>
                `).join('')}
            </div>

            <div class="panel">
                <h2>Recent loans</h2>
                ${loanTable(data.loans.slice(-5).reverse())}
            </div>
        `;

    } else {

        let action = '';

        if (page === 'Books') {
            action = btn('+ Add book', 'book');
        }

        if (page === 'Members') {
            action = btn('+ Add member', 'member');
        }

        if (page === 'Loans & Returns') {
            action = btn('+ Issue book', 'issue');
        }

        html = `
            <div class="panel">
                <div class="toolbar">
                    <input id="search"
                        aria-label="Search records"
                        placeholder="Search records..."
                        value="${esc(search)}">

                    ${action}
                </div>

                <div id="results"></div>
            </div>
        `;
    }

    $('content').innerHTML = html;

    if (page !== 'Overview') {
        renderResults();
    }
}

// Search and display records

function renderResults() {

    let html;

    if (page === 'Books') {

        html = table(
            ['Title', 'Author', 'ISBN', 'Copies', 'Available', 'Actions'],

            data.books
                .filter(b => matches(b.title, b.author, b.isbn))
                .map(b => [
                    esc(b.title),
                    esc(b.author),
                    esc(b.isbn),
                    b.copies,
                    available(b),

                    btn('Edit', 'book', b.id, 'secondary') +
                    btn('Delete', 'delete-book', b.id, 'danger')
                ])
        );

    } else if (page === 'Members') {

        html = table(
            ['Name', 'Email', 'Actions'],

            data.members
                .filter(m => matches(m.name, m.email))
                .map(m => [
                    esc(m.name),
                    esc(m.email),

                    btn('Edit', 'member', m.id, 'secondary') +
                    btn('Delete', 'delete-member', m.id, 'danger')
                ])
        );

    } else {

        html = loanTable(
            data.loans.filter(l =>
                (page !== 'Overdue' || overdue(l)) &&
                matches(title(l.book), member(l.member), l.due)
            ).slice().reverse()
        );
    }

    $('results').innerHTML = html;
}

// Form fields

function field(label, name, value = '', type = 'text', extra = '') {

    return `
        <label>
            ${label}
            <input name="${name}"
                type="${type}"
                value="${esc(value)}"
                required ${extra}>
        </label>
    `;
}

function select(label, name, options) {

    return `
        <label>
            ${label}
            <select name="${name}" required>
                <option value="">Choose...</option>

                ${options.map(([value, text]) => `
                    <option value="${esc(value)}">
                        ${esc(text)}
                    </option>
                `).join('')}
            </select>
        </label>
    `;
}

// Modal form

function modal(heading, fields, submit) {

    $('form').innerHTML = `
        <h2>${heading}</h2>

        ${fields}

        <p id="error" role="alert" style="color:#a83745"></p>

        <div class="actions">
            <button type="button"
                class="secondary"
                id="cancel">
                Cancel
            </button>

            <button type="submit">Save</button>
        </div>
    `;

    $('cancel').onclick = () => $('modal').close();

    $('form').onsubmit = e => {
        e.preventDefault();

        const values = Object.fromEntries(
            new FormData(e.currentTarget)
        );

        const error = submit(values);

        if (error) {
            $('error').textContent = error;
        } else {
            $('modal').close();
        }
    };

    $('modal').showModal();
}

// Application operations

function perform(action, id) {

    // Add or edit book

    if (action === 'book') {

        const book = data.books.find(b => b.id === id);

        modal(
            book ? 'Edit book' : 'Add book',

            field('Title', 'title', book?.title) +
            field('Author', 'author', book?.author) +
            field('ISBN', 'isbn', book?.isbn) +
            field(
                'Number of copies',
                'copies',
                book?.copies ?? 1,
                'number',
                'min="1" step="1" max="9999"'
            ),

            values => {

                const copies = Number(values.copies);

                if (
                    !values.title.trim() ||
                    !values.author.trim() ||
                    !values.isbn.trim()
                ) {
                    return 'Complete all fields.';
                }

                if (data.books.some(b =>
                    b.id !== id &&
                    b.isbn === values.isbn.trim()
                )) {
                    return 'ISBN already exists.';
                }

                if (
                    !Number.isInteger(copies) ||
                    copies < 1 ||
                    copies > 9999 ||
                    copies < active().filter(l => l.book === id).length
                ) {
                    return 'Enter a valid number of copies covering active loans.';
                }

                const record = {
                    id: book?.id || uid(),
                    title: values.title.trim(),
                    author: values.author.trim(),
                    isbn: values.isbn.trim(),
                    copies
                };

                if (book) {
                    Object.assign(book, record);
                } else {
                    data.books.push(record);
                }

                save('Book saved successfully.');
            }
        );
    }

    // Add or edit member

    if (action === 'member') {

        const m = data.members.find(x => x.id === id);

        modal(
            m ? 'Edit member' : 'Register member',

            field('Name', 'name', m?.name) +
            field('Email', 'email', m?.email, 'email'),

            values => {

                if (!values.name.trim()) {
                    return 'Enter a member name.';
                }

                if (data.members.some(x =>
                    x.id !== id &&
                    x.email.toLowerCase() ===
                    values.email.trim().toLowerCase()
                )) {
                    return 'Email already registered.';
                }

                const record = {
                    id: m?.id || uid(),
                    name: values.name.trim(),
                    email: values.email.trim()
                };

                if (m) {
                    Object.assign(m, record);
                } else {
                    data.members.push(record);
                }

                save('Member saved successfully.');
            }
        );
    }

    // Issue book

    if (action === 'issue') {

        modal(
            'Issue a book',

            select(
                'Book',
                'book',
                data.books.filter(b => available(b) > 0)
                    .map(b => [
                        b.id,
                        `${b.title} (${available(b)} available)`
                    ])
            ) +

            select(
                'Member',
                'member',
                data.members.map(m => [m.id, m.name])
            ) +

            field(
                'Due date',
                'due',
                date(14),
                'date',
                `min="${date()}"`
            ),

            values => {

                const book = data.books.find(
                    b => b.id === values.book
                );

                if (
                    !book ||
                    available(book) < 1 ||
                    !data.members.some(m => m.id === values.member)
                ) {
                    return 'Choose an available book and member.';
                }

                if (values.due < date()) {
                    return 'Due date cannot be in the past.';
                }

                data.loans.push({
                    id: uid(),
                    book: values.book,
                    member: values.member,
                    issued: date(),
                    due: values.due,
                    returned: null
                });

                save('Book issued successfully.');
            }
        );
    }

    // Return book

    if (action === 'return') {

        const loan = data.loans.find(l => l.id === id);

        if (
            loan &&
            !loan.returned &&
            confirm('Record this book return?')
        ) {
            loan.returned = date();

            save('Book returned. Availability updated.');
        }
    }

    // Delete book or member

    if (action.startsWith('delete-')) {

        const isBook = action === 'delete-book';

        const property = isBook ? 'book' : 'member';
        const list = isBook ? 'books' : 'members';

        if (data.loans.some(l => l[property] === id)) {

            $('notice').textContent =
                'Cannot delete a record linked to loan history.';

            return;
        }

        if (confirm('Delete this record?')) {

            data[list] = data[list].filter(x => x.id !== id);

            save('Record deleted successfully.');
        }
    }
}

// Event listeners

document.addEventListener('click', e => {

    const button = e.target.closest('button');

    if (!button) return;

    if (button.dataset.page) {
        navigate(button.dataset.page);
    }

    if (button.dataset.action) {
        perform(
            button.dataset.action,
            button.dataset.id
        );
    }
});

document.addEventListener('input', e => {

    if (e.target.id === 'search') {
        search = e.target.value;
        renderResults();
    }
});

// Start application

render();
