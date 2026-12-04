# MySQL 8 as a Render private service (Render has no managed MySQL). Its data sits on a disk mounted at /var/lib/mysql.
# The settings keep memory use low enough for a small instance. The data folder is one level inside the disk.
FROM mysql:8.4
CMD ["mysqld", "--datadir=/var/lib/mysql/data", "--performance-schema=OFF", "--innodb-buffer-pool-size=128M", "--max-connections=40", "--skip-log-bin", "--mysqlx=OFF", "--skip-name-resolve", "--character-set-server=utf8mb4"]
