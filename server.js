const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// conexion a db patrimonio
const db_patrimonio = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "SudoAptInstallOpsec", //este da problemas generalmente, pero se que el permiso se tiene que dar al archivo en para ejecutar el server sin ser root
    // el permiso se le da al usuario que hostea el server, no en la terminal , no se por que en windows no pasa lo mismo

    database: "db_patrimonio"
});

// conexion a db reservas
const db_reservas = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "SudoAptInstallOpsec",
    database: "db_reservas"
});
db_patrimonio.connect(err => {
    if(err) console.log("error patrimonio", err);
    else console.log("db patrimonio ok");
});

db_reservas.connect(err => {
    if(err) console.log("error reservas", err);
    else console.log("db reservas ok");
});

app.post("/create_space", (req, res) => {

    const data = req.body;

    let sql = `
        insert into cultural_space 
        (space_name, max_capacity, conservation_status, admin_dependency, is_operational)
        values (?, ?, ?, ?, true)
    `;

    db_patrimonio.query(sql, [
        data.space_name,
        data.max_capacity,
        data.conservation_status,
        data.admin_dependency
    ], (err) => {
        if(err){
            console.log(err);
            return res.send("error creating space");
        }

        res.send("space created");
    });
});

app.post("/create_reservation", (req, res) => {

    const d = req.body;

    // primero miro si el espacio existe (si no pues, valio verga)
    db_patrimonio.query(
        "select * from cultural_space where id=?",
        [d.space_id],
        (err, result) => {

            if(err){
                console.log(err);
                return res.send("db error");
            }

            if(result.length == 0){
                return res.send("space not exists");
            }

            let space = result[0];

        
            if(!space.is_operational){
                return res.send("space not operational");
            }






            if(d.requested_capacity > space.max_capacity){
                return res.send("capacity exceeded");
            }



            db_reservas.query(
                `select * from reservation 
                 where space_id=? 
                 and reservation_status='approved'
                 and (
                    start_datetime < ? AND end_datetime > ?
                 )`,
                [d.space_id, d.end_datetime, d.start_datetime],
                (err2, result2) => {

                    if(err2){
                        console.log(err2);
                        return res.send("db error 2");
                    }

                    if(result2.length > 0){
                        return res.send("time conflict");
                    }

                    db_reservas.query(
                        `insert into reservation 
                        (space_id, organization_name, requested_capacity, start_datetime, end_datetime, reservation_status)
                        values (?, ?, ?, ?, ?, 'pending')`,
                        [
                            d.space_id,
                            d.organization_name,
                            d.requested_capacity,
                            d.start_datetime,
                            d.end_datetime
                        ],
                        (err3) => {

                            if(err3){
                                console.log(err3);
                                return res.send("error insert");
                            }

                            res.send("reservation created");
                        }
                    );
                }
            );
        }
    );
});


// Esto es muy  parecido a cuando consigues clonar repositorios en linux, por eso me acuerdo

app.get("/get_status/:id", (req, res) => {

    db_reservas.query(
        "select reservation_status from reservation where id=?",
        [req.params.id],
        (err, result) => {

            if(err){
                console.log(err);
                return res.json({status:"error"});
            }

            if(result.length == 0){
                return res.json({status:"not found"});
            }

            res.json({status: result[0].reservation_status});
        }
    );
});


// aqui se aloja mi html de escasos recursos(mentales)
app.listen(5000, () => {
    console.log("server running on http://localhost:5000");
});