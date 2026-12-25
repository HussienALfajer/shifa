// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sign_in_birth_year.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SignInBirthYear _$SignInBirthYearFromJson(Map<String, dynamic> json) =>
    SignInBirthYear(
      newHolder: json['newHolder'] as bool?,
      year: (json['year'] as num?)?.toInt(),
    );

Map<String, dynamic> _$SignInBirthYearToJson(SignInBirthYear instance) =>
    <String, dynamic>{'newHolder': ?instance.newHolder, 'year': ?instance.year};
