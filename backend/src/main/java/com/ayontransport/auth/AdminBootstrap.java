package com.ayontransport.auth;

import com.ayontransport.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the owner account on first start (credentials from env vars). */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final AdminUserRepository users;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    public AdminBootstrap(AdminUserRepository users, PasswordEncoder encoder, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.count() > 0) return;
        var a = props.admin();
        users.save(new AdminUser(a.bootstrapName(), a.bootstrapPhone(),
                encoder.encode(a.bootstrapPassword()), AdminUser.Role.OWNER));
        log.warn("Created bootstrap OWNER account for {} — change the password!", a.bootstrapPhone());
    }
}
