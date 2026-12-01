using ClinicSpace.Api.Data;
using ClinicSpace.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddDbContext<ClinicSpaceDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("ClinicSpace")));
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<DatabaseSeeder>();

var app = builder.Build();

// Create the database and load seed data (Development only).
if (app.Configuration.GetValue("Database:MigrateOnStartup", false))
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<ClinicSpaceDbContext>().Database.MigrateAsync();
    await scope.ServiceProvider.GetRequiredService<DatabaseSeeder>()
        .SeedAsync(includeDemoUsers: app.Configuration.GetValue("Database:SeedDemoUsers", false));
}

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));

app.Run();

public partial class Program;
